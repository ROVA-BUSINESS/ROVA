import { verifyStatementAccess } from './_auth.js';

function deterministicFallback({ direction, description, userExplanation, mode, categories }) {
  const text = `${description || ''} ${userExplanation || ''}`.toLowerCase();

  const findCat = (keywords, preferredType) => {
    const list = categories || [];
    const sameType = list.filter((c) => c.type === preferredType);
    const hit =
      sameType.find((c) => keywords.some((k) => String(c.name || '').toLowerCase().includes(k))) ||
      list.find((c) => keywords.some((k) => String(c.name || '').toLowerCase().includes(k)));
    return hit ? { id: hit.id, name: hit.name } : null;
  };

  if (mode === 'pit') {
    if (/(salary|employer|payroll|wage|monthly pay|stipend)/i.test(text)) {
      const cat = findCat(['salary', 'sales', 'income', 'other income'], 'income');
      return {
        categoryId: cat?.id || null,
        categoryName: cat?.name || 'Employment Income / Salary',
        classificationType: 'ordinary',
        pitBucket: 'employment_income',
        confidence: 0.9,
        reasoning: 'Identified as salary or employment compensation based on your description.',
      };
    }
    if (/(loan|borrow|disbursement|credit facility)/i.test(text)) {
      return {
        categoryId: null,
        categoryName: 'Loan Receipt (Non-Taxable)',
        classificationType: 'loan',
        pitBucket: 'loan',
        confidence: 0.92,
        reasoning: 'Loan proceeds are non-taxable liabilities, not taxable income.',
      };
    }
    if (/(own account|personal transfer|family|friend|allowance|pocket money|gift|brother|sister|mom|dad|wife|husband|cashbox|spend & save|savings)/i.test(text)) {
      return {
        categoryId: null,
        categoryName: 'Personal Transfer (Non-Taxable)',
        classificationType: 'transfer',
        pitBucket: 'personal_transfer',
        confidence: 0.88,
        reasoning: 'Personal or family transfers and self-transfers are not taxable income.',
      };
    }
    if (/(capital|invest|owner fund|equity)/i.test(text)) {
      return {
        categoryId: null,
        categoryName: 'Capital Contribution',
        classificationType: 'capital_contribution',
        pitBucket: 'capital_contribution',
        confidence: 0.88,
        reasoning: 'Owner capital injections are equity contributions, not taxable income.',
      };
    }
    if (/(refund|reversal|cashback|returned)/i.test(text)) {
      return {
        categoryId: null,
        categoryName: 'Refund / Reversal (Non-Taxable)',
        classificationType: 'ordinary',
        pitBucket: 'refund_non_income',
        confidence: 0.9,
        reasoning: 'Refunds and payment reversals are non-income receipts.',
      };
    }
    if (/(client|customer|sale|invoice|business|freelance|consulting|contract|shop|store|payment for)/i.test(text)) {
      const cat = findCat(['sales', 'service', 'revenue'], 'income');
      return {
        categoryId: cat?.id || null,
        categoryName: cat?.name || 'Business Income',
        classificationType: 'ordinary',
        pitBucket: 'business_income',
        confidence: 0.86,
        reasoning: 'Matched as business or freelance income from customer payments.',
      };
    }
    return {
      categoryId: null,
      categoryName: 'Other Taxable Income',
      classificationType: 'ordinary',
      pitBucket: 'other_taxable_income',
      confidence: 0.6,
      reasoning: 'Needs your confirmation to verify whether this receipt is taxable or non-taxable.',
    };
  }

  // Financial Records Mode
  if (/(own account|self transfer|cashbox|spend & save|between my account|internal transfer)/i.test(text)) {
    return {
      categoryId: null,
      categoryName: 'Internal Transfer',
      classificationType: 'transfer',
      pitBucket: 'personal_transfer',
      confidence: 0.93,
      reasoning: 'Transfer between your own accounts — excluded from P&L to prevent double-counting.',
    };
  }
  if (/(loan|borrow|repayment|installment loan|cash loan)/i.test(text)) {
    return {
      categoryId: null,
      categoryName: direction === 'in' ? 'Loan Received' : 'Loan Repayment',
      classificationType: 'loan',
      pitBucket: 'loan',
      confidence: 0.9,
      reasoning: 'Treated as a balance sheet loan movement rather than operating profit/loss.',
    };
  }
  if (/(capital|owner deposit|invested into business)/i.test(text) && direction === 'in') {
    return {
      categoryId: null,
      categoryName: 'Capital Contribution',
      classificationType: 'capital_contribution',
      pitBucket: 'capital_contribution',
      confidence: 0.88,
      reasoning: 'Recorded as owner equity / capital contribution on the Balance Sheet.',
    };
  }

  if (direction === 'in') {
    const cat = findCat(['sales', 'service', 'revenue', 'other income'], 'income');
    return {
      categoryId: cat?.id || null,
      categoryName: cat?.name || 'Sales / Service Revenue',
      classificationType: 'ordinary',
      pitBucket: 'business_income',
      confidence: 0.78,
      reasoning: 'Suggested as operating business inflow based on the description.',
    };
  }

  // Expense rules
  const expenseRules = [
    { re: /(electricity|nepa|phcn|ekedc|ikedc|aedc|ibedc|power|water|utility|utilities|generator|fuel|diesel)/i, keys: ['utilities', 'fuel', 'electricity'], fallback: 'Utilities' },
    { re: /(airtime|data|bundle|mtn|airtel|glo|9mobile|internet|wifi|starlink)/i, keys: ['airtime', 'internet', 'data', 'telecom'], fallback: 'Airtime & Data' },
    { re: /(rent|lease|shop rent|office space)/i, keys: ['rent'], fallback: 'Rent' },
    { re: /(salary|salaries|staff pay|wages|payroll)/i, keys: ['salaries', 'wages', 'payroll'], fallback: 'Salaries & Wages' },
    { re: /(uber|bolt|transport|delivery|logistics|dispatch|bus|flight|fare)/i, keys: ['transport', 'logistics', 'travel'], fallback: 'Transportation' },
    { re: /(stock|inventory|goods|supplier|wholesale|restock|merchandise)/i, keys: ['inventory', 'purchases', 'direct costs'], fallback: 'Inventory Purchase' },
    { re: /(ads|advert|marketing|facebook|instagram|promo|meta|google ads)/i, keys: ['marketing', 'advert'], fallback: 'Marketing & Advertising' },
    { re: /(stamp duty|ussd|levy|bank charge|sms charge|transfer fee|card maintenance)/i, keys: ['bank charges', 'bank fee'], fallback: 'Bank Charges' },
    { re: /(laptop|printer|pos machine|equipment|furniture|vehicle|generator purchase|machinery|asset)/i, keys: ['equipment', 'fixed asset', 'office'], fallback: 'Equipment / Fixed Asset', classType: 'asset_purchase' },
  ];

  for (const rule of expenseRules) {
    if (rule.re.test(text)) {
      const cat = findCat(rule.keys, 'expense');
      return {
        categoryId: cat?.id || null,
        categoryName: cat?.name || rule.fallback,
        classificationType: rule.classType || 'ordinary',
        pitBucket: 'expense_excluded',
        confidence: 0.88,
        reasoning: `Matched "${rule.fallback}" from your explanation and transaction details.`,
      };
    }
  }

  const fallbackCat = findCat(['miscellaneous', 'other', 'operating'], 'expense');
  return {
    categoryId: fallbackCat?.id || null,
    categoryName: fallbackCat?.name || 'Miscellaneous Expense',
    classificationType: 'ordinary',
    pitBucket: 'expense_excluded',
    confidence: 0.62,
    reasoning: 'Please confirm or pick the closest category from your Chart of Accounts.',
  };
}

export default async function classifyHandler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const auth = await verifyStatementAccess(req);
  if (!auth.ok) {
    return res.status(auth.status).json({ error: auth.error });
  }

  const {
    mode = 'financial_records',
    direction = 'out',
    counterparty = '',
    sampleDescriptions = [],
    transactionCount = 1,
    totalAmount = 0,
    userExplanation = '',
    categories = [],
  } = req.body || {};

  // Backend mode enforcement
  if (mode === 'financial_records' && !auth.access.canUseFinancialRecords) {
    return res.status(403).json({
      error: 'Financial Records Mode requires an active ROVA Business subscription (₦15,000/month or ₦500/day).',
    });
  }
  if (mode === 'pit' && !auth.access.canUsePitMode) {
    return res.status(403).json({
      error: 'Personal Income Tax Mode requires ROVA Business or a ₦5,000 Tax Filing payment.',
    });
  }

  const combinedDesc = [counterparty, ...(sampleDescriptions || []).slice(0, 4)].filter(Boolean).join(' | ');
  const fallback = deterministicFallback({
    direction,
    description: combinedDesc,
    userExplanation,
    mode,
    categories,
  });

  const deepseekKey = process.env.DEEPSEEK_API_KEY || '';
  const openaiKey = process.env.OPENAI_API_KEY || '';

  if (!deepseekKey && !openaiKey) {
    return res.status(200).json({ success: true, source: 'rules', suggestion: fallback });
  }

  try {
    const catListText = (categories || [])
      .slice(0, 45)
      .map((c) => `- ${c.name} (${c.type})`)
      .join('\n');

    const systemPrompt = `You are RovaFlow's Nigerian accounting & tax classification assistant.
Return ONLY valid JSON with keys:
{
  "categoryName": string (must match one of the user's categories if applicable, or a clear short accounting category),
  "classificationType": "ordinary" | "asset_purchase" | "owner_drawings" | "capital_contribution" | "loan" | "transfer",
  "pitBucket": "" | "employment_income" | "business_income" | "other_taxable_income" | "loan" | "personal_transfer" | "capital_contribution" | "refund_non_income" | "expense_excluded",
  "confidence": number (0.0 to 1.0),
  "reasoning": string (1 short plain-English sentence for a Nigerian business owner)
}
Rules:
- Never classify own-account transfers, savings wallet moves, loans, or refunds as taxable income or operating P&L expenses.
- In Personal Income Tax (pit) mode, carefully distinguish employment_income, business_income, other_taxable_income vs non-taxable loan, personal_transfer, capital_contribution, refund_non_income.
- Respect the user's plain-English explanation as primary context.`;

    const userPrompt = `Mode: ${mode}
Direction: ${direction === 'in' ? 'Money In (Credit)' : 'Money Out (Debit)'}
Counterparty / Group: ${counterparty || 'Unknown'}
Transaction count: ${transactionCount}
Total amount: ₦${Number(totalAmount || 0).toLocaleString()}
Sample bank descriptions: ${(sampleDescriptions || []).slice(0, 5).join(' ; ')}
User explanation: "${userExplanation || 'None provided'}"

Available RovaFlow Categories:
${catListText || '- Sales / Service Revenue (income)\n- Utilities (expense)\n- Airtime & Data (expense)\n- Rent (expense)\n- Salaries & Wages (expense)\n- Transportation (expense)\n- Inventory Purchase (expense)\n- Marketing (expense)\n- Bank Charges (expense)\n- Equipment (expense)'}`;

    const endpoint = deepseekKey
      ? 'https://api.deepseek.com/chat/completions'
      : 'https://api.openai.com/v1/chat/completions';
    const apiKey = deepseekKey || openaiKey;
    const model = deepseekKey ? 'deepseek-chat' : 'gpt-4o-mini';

    const aiRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!aiRes.ok) {
      return res.status(200).json({ success: true, source: 'rules', suggestion: fallback });
    }

    const aiData = await aiRes.json();
    const rawContent = aiData?.choices?.[0]?.message?.content || '{}';
    const parsed = JSON.parse(rawContent);

    const matchedCat = (categories || []).find(
      (c) => String(c.name || '').toLowerCase() === String(parsed.categoryName || '').toLowerCase()
    ) || (categories || []).find(
      (c) => String(c.name || '').toLowerCase().includes(String(parsed.categoryName || '').toLowerCase())
    );

    const validClassTypes = new Set([
      'ordinary',
      'asset_purchase',
      'owner_drawings',
      'capital_contribution',
      'loan',
      'transfer',
    ]);
    const validPitBuckets = new Set([
      '',
      'employment_income',
      'business_income',
      'other_taxable_income',
      'loan',
      'personal_transfer',
      'capital_contribution',
      'refund_non_income',
      'expense_excluded',
    ]);

    return res.status(200).json({
      success: true,
      source: deepseekKey ? 'deepseek' : 'openai',
      suggestion: {
        categoryId: matchedCat?.id || fallback.categoryId,
        categoryName: matchedCat?.name || parsed.categoryName || fallback.categoryName,
        classificationType: validClassTypes.has(parsed.classificationType)
          ? parsed.classificationType
          : fallback.classificationType,
        pitBucket: validPitBuckets.has(parsed.pitBucket) ? parsed.pitBucket : fallback.pitBucket,
        confidence: Number(parsed.confidence) || fallback.confidence,
        reasoning: String(parsed.reasoning || fallback.reasoning),
      },
    });
  } catch (err) {
    console.error('[statement/classify] AI fallback:', err);
    return res.status(200).json({ success: true, source: 'rules', suggestion: fallback });
  }
}
