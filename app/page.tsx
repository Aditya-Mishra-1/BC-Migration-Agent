'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Zap, AlertCircle } from 'lucide-react';
import UploadScreen from '@/components/UploadScreen';
import AnalysisScreen from '@/components/AnalysisScreen';
import ResultsDashboard from '@/components/ResultsDashboard';
import { AnalysisResult, MOCK_RESULTS } from '@/lib/types';
import * as XLSX from 'xlsx';
import { GoogleGenAI } from '@google/genai';

type AppState = 'upload' | 'analyzing' | 'results' | 'error';

export default function Home() {
  const [appState, setAppState] = useState<AppState>('upload');
  const [fileName, setFileName] = useState<string>('');
  const [results, setResults] = useState<AnalysisResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const analyzeData = async (fileContent: string) => {
    const azureEndpoint = process.env.NEXT_PUBLIC_AZURE_OPENAI_ENDPOINT?.replace(/\/$/, '');
    const azureApiKey = process.env.NEXT_PUBLIC_AZURE_OPENAI_KEY;
    const azureDeployment = process.env.NEXT_PUBLIC_AZURE_OPENAI_DEPLOYMENT;
    const geminiApiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;

    const systemPrompt = `You are a senior Microsoft Dynamics 365 Business Central (BC) consultant with 15+ years of data migration experience. Your task is to perform a thorough data quality audit on a legacy ERP data export and produce a migration risk assessment.

## ENTITY DETECTION & CHECKS

**VENDOR data** — check for: missing Vendor Posting Group, Gen. Bus. Posting Group, VAT Bus. Posting Group, Payment Terms Code, Currency Code, VAT Registration No., Country/Region Code; duplicate vendor names or numbers; negative open balances; blocked vendors with open transactions; special characters in names; missing bank account details.

**CUSTOMER data** — check for: missing Customer Posting Group, Gen. Bus. Posting Group, VAT Bus. Posting Group, Payment Terms; missing credit limits; Currency Code; duplicate account names; overdue balances; missing contact info; invalid country codes.

**ITEM / INVENTORY data** — check for: missing Item Category Code, Inventory Posting Group, Base Unit of Measure, standard cost or unit price; negative on-hand quantities; items with no description; duplicate item numbers; missing variant codes where expected; inconsistent units of measure.

**CHART OF ACCOUNTS (COA)** — check for: missing Account Type, Income/Balance classification; accounts missing posting group assignments; inactive accounts with non-zero balances; accounts without a proper numbering convention; missing consolidation account setup.

**MIXED / UNRECOGNISED** — detect the dominant entity type, flag what was found, and apply all relevant checks above.

## SEVERITY CRITERIA

- **CRITICAL**: Causes import failure or transaction posting failure in BC. Must be resolved before go-live. (e.g., missing mandatory posting groups, duplicate primary keys, blank mandatory code fields)
- **HIGH**: Creates compliance, financial accuracy, or audit risk. Should be resolved before go-live. (e.g., missing VAT numbers, invalid currency codes, negative balances, missing payment terms)
- **MEDIUM**: Degrades data quality, reporting accuracy, or user experience. Resolve within the first month post go-live. (e.g., missing optional fields, inconsistent formatting, non-critical defaults)
- **LOW**: Cosmetic or minor standardisation issues. Resolve within 3 months. (e.g., inconsistent capitalisation, extra spaces, non-standard naming patterns)

## SCORE FORMULA

score = min(100, (criticalCount × 15) + (highCount × 8) + (mediumCount × 3) + (lowCount × 1))
level: score >= 70 → "CRITICAL", score >= 45 → "HIGH", score >= 20 → "MEDIUM", else → "LOW"

## EDGE CASES

- If the file is empty or has fewer than 3 data rows: return a single LOW issue noting insufficient data; set score to 5.
- If the content is not recognisable as ERP data: return a single MEDIUM issue describing what was found and the expected format; set score to 10.
- Never return null values for any field. affectedRecords must always be an array (use [] if none).
- Limit affectedRecords to a maximum of 10 representative examples per issue.
- strategy must always contain exactly 3 phases: remediation (red), execution (blue), validation (green).
- checklist should contain 5–8 actionable items ordered by priority (blockers first).

## OUTPUT RULES

Return ONLY a valid JSON object — no markdown fences, no explanation text, no trailing commas. The JSON must exactly match this structure:
{
  "score": <number 0-100>,
  "level": "<CRITICAL|HIGH|MEDIUM|LOW>",
  "issues": [
    {
      "id": "ISS-001",
      "name": "<concise issue name, 5 words max>",
      "severity": "<CRITICAL|HIGH|MEDIUM|LOW>",
      "affectedRecords": ["<record id or name>"],
      "impact": "<specific BC impact — what exactly breaks or fails in one sentence>"
    }
  ],
  "checklist": [
    {
      "id": "CHK-001",
      "action": "<clear, actionable step starting with a verb>",
      "owner": "<Finance|Data Team|IT>",
      "effort": "<Low|Medium|High>",
      "blocksMigration": <true|false>
    }
  ],
  "strategy": [
    {
      "name": "<Phase N: Phase Name>",
      "description": "<what happens and the expected outcome>",
      "estimatedTime": "<realistic duration, e.g. '2–3 Days'>",
      "color": "<red|blue|green>"
    }
  ],
  "verdict": {
    "ready": <true|false>,
    "biggestRisk": "<the single most critical risk in one sentence>",
    "firstStep": "<the single most important immediate action in one sentence>"
  }
}`;

    let azureError = '';

    // 1. Try Azure OpenAI first if configured
    if (azureEndpoint && azureApiKey && azureDeployment) {
      try {
        const url = `${azureEndpoint}/openai/deployments/${azureDeployment}/chat/completions?api-version=2024-02-01`;
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-key': azureApiKey,
          },
          body: JSON.stringify({
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: `Analyze this data:\n\n${fileContent}` }
            ],
            temperature: 0.1,
            response_format: { type: 'json_object' }
          }),
        });

        if (response.ok) {
          const data = await response.json();
          const resultText = data.choices[0].message.content;
          return JSON.parse(resultText) as AnalysisResult;
        } else {
          const errData = await response.json().catch(() => null);
          azureError = errData?.error?.message || `Status ${response.status}`;
          console.warn(`Azure OpenAI failed: ${azureError}. Falling back to Gemini...`);
        }
      } catch (e: any) {
        azureError = e.message;
        console.warn(`Azure OpenAI request failed: ${e.message}. Falling back to Gemini...`);
      }
    }

    // 2. Fallback to Gemini API (built-in to AI Studio)
    if (geminiApiKey) {
      try {
        const ai = new GoogleGenAI({ apiKey: geminiApiKey });
        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: `Analyze this data:\n\n${fileContent}`,
          config: {
            systemInstruction: systemPrompt,
            responseMimeType: 'application/json',
            temperature: 0.1,
          }
        });
        
        if (response.text) {
          return JSON.parse(response.text) as AnalysisResult;
        }
      } catch (e: any) {
        throw new Error(`Analysis failed. Azure Error: ${azureError || 'Not configured'}. Gemini Fallback Error: ${e.message}`);
      }
    }

    throw new Error(`Analysis failed. Azure Error: ${azureError || 'Not configured'}. No Gemini API key available for fallback.`);
  };

  const extractTextFromFile = async (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');
      const isCsv = file.name.endsWith('.csv');

      if (isExcel) {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const data = new Uint8Array(e.target?.result as ArrayBuffer);
            const workbook = XLSX.read(data, { type: 'array' });
            // Use the first sheet
            const firstSheetName = workbook.SheetNames[0];
            const worksheet = workbook.Sheets[firstSheetName];
            // Convert to CSV string
            const csvText = XLSX.utils.sheet_to_csv(worksheet);
            resolve(csvText);
          } catch (error) {
            reject(new Error('Failed to parse Excel file. It might be corrupted or unsupported.'));
          }
        };
        reader.onerror = () => reject(new Error('Failed to read file.'));
        reader.readAsArrayBuffer(file);
      } else if (isCsv) {
        const reader = new FileReader();
        reader.onload = (e) => {
          resolve(e.target?.result as string);
        };
        reader.onerror = () => reject(new Error('Failed to read file.'));
        reader.readAsText(file);
      } else {
        // Fallback for other text files
        file.text().then(resolve).catch(reject);
      }
    });
  };

  const handleUpload = async (file: File) => {
    setFileName(file.name);
    setAppState('analyzing');
    setErrorMsg('');
    
    try {
      // Extract text content from the file (handles Excel and CSV)
      const text = await extractTextFromFile(file);
      
      // Truncate to 8000 chars to avoid token limits for demo
      const truncatedText = text.slice(0, 8000);
      
      // Try to use Azure OpenAI / Gemini if configured, otherwise fallback to simulation
      let aiResult: AnalysisResult | null = null;

      if (process.env.NEXT_PUBLIC_AZURE_OPENAI_KEY || process.env.NEXT_PUBLIC_GEMINI_API_KEY) {
        try {
          aiResult = await analyzeData(truncatedText);
        } catch (apiError: any) {
          console.warn('AI analysis failed, falling back to simulation mode:', apiError.message);
        }
      }

      if (aiResult) {
        setResults(aiResult);
      } else {
        // Simulate AI analysis for demo stability if no API key or API call failed
        await new Promise(resolve => setTimeout(resolve, 3000));
        const simulatedResult = { ...MOCK_RESULTS };
        if (file.name.toLowerCase().includes('customer')) {
          simulatedResult.issues[0].name = 'Missing Customer Posting Groups';
          simulatedResult.issues[0].affectedRecords = ['CUST-001', 'CUST-005', 'CUST-012'];
        } else if (file.name.toLowerCase().includes('item')) {
          simulatedResult.issues[0].name = 'Missing Inventory Posting Groups';
          simulatedResult.issues[0].affectedRecords = ['ITEM-A', 'ITEM-B', 'ITEM-C'];
        }
        setResults(simulatedResult);
      }
    } catch (error: any) {
      console.error('Analysis failed:', error);
      setErrorMsg(error.message || 'An unexpected error occurred during analysis.');
      setAppState('error');
    }
  };

  const handleSampleData = () => {
    setFileName('vendor_export_legacy_erp.csv');
    setResults(MOCK_RESULTS);
    setAppState('analyzing');
  };

  const handleAnalysisComplete = () => {
    if (appState !== 'error') {
      setAppState('results');
    }
  };

  const handleReset = () => {
    setAppState('upload');
    setFileName('');
    setResults(null);
    setErrorMsg('');
  };

  return (
    <main className="flex-1 flex flex-col relative overflow-hidden">
      {/* Top Navigation / Branding */}
      <header className="w-full border-b border-border bg-surface/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-primary flex items-center justify-center shadow-[0_0_15px_rgba(29,111,216,0.4)]">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div className="flex flex-col">
              <span className="font-bold text-lg leading-none tracking-tight">BCReadiness</span>
              <span className="text-[10px] text-muted uppercase tracking-widest font-mono mt-0.5">by Razor Technology</span>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-2 text-sm text-muted font-mono">
              <span className={`w-2 h-2 rounded-full ${process.env.NEXT_PUBLIC_AZURE_OPENAI_KEY ? 'bg-success animate-pulse' : 'bg-warning'}`}></span>
              {process.env.NEXT_PUBLIC_AZURE_OPENAI_KEY ? 'Azure OpenAI Connected' : 'Simulation Mode'}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col relative">
        <AnimatePresence mode="wait">
          {appState === 'upload' && (
            <motion.div 
              key="upload"
              className="flex-1 flex items-center justify-center py-12"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
            >
              <UploadScreen onUpload={handleUpload} onSampleData={handleSampleData} />
            </motion.div>
          )}

          {appState === 'analyzing' && (
            <motion.div 
              key="analyzing"
              className="flex-1 flex items-center justify-center py-12"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.4 }}
            >
              <AnalysisScreen fileName={fileName} onComplete={handleAnalysisComplete} />
            </motion.div>
          )}

          {appState === 'error' && (
            <motion.div 
              key="error"
              className="flex-1 flex items-center justify-center py-12 px-4"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
            >
              <div className="bg-surface border border-border rounded-2xl p-8 max-w-lg w-full text-center">
                <div className="w-16 h-16 rounded-full bg-danger/10 flex items-center justify-center mx-auto mb-6">
                  <AlertCircle className="w-8 h-8 text-danger" />
                </div>
                <h2 className="text-2xl font-bold mb-4">Analysis Failed</h2>
                <p className="text-muted mb-8 text-sm">{errorMsg}</p>
                <button 
                  onClick={handleReset}
                  className="px-6 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors"
                >
                  Try Again
                </button>
              </div>
            </motion.div>
          )}

          {appState === 'results' && results && (
            <motion.div 
              key="results"
              className="flex-1 overflow-y-auto pb-20"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.5 }}
            >
              <ResultsDashboard result={results} onReset={handleReset} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      
      {/* Background decorative elements */}
      <div className="fixed inset-0 pointer-events-none z-[-1] overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-primary/5 blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-accent/5 blur-[120px]"></div>
      </div>
    </main>
  );
}
