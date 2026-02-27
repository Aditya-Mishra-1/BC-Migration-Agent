'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  AlertTriangle, 
  CheckCircle, 
  Info, 
  ShieldAlert, 
  RefreshCw, 
  Download,
  ChevronRight,
  ListTodo,
  TrendingUp,
  FileWarning,
  Loader2
} from 'lucide-react';
import { AnalysisResult, IssueSeverity, Issue } from '@/lib/types';
import * as htmlToImage from 'html-to-image';
import jsPDF from 'jspdf';

interface ResultsDashboardProps {
  result: AnalysisResult;
  onReset: () => void;
}

const SEVERITY_COLORS = {
  CRITICAL: 'text-danger border-danger bg-danger/10',
  HIGH: 'text-warning border-warning bg-warning/10',
  MEDIUM: 'text-accent border-accent bg-accent/10',
  LOW: 'text-success border-success bg-success/10'
};

const SEVERITY_HEX = {
  CRITICAL: '#C0392B',
  HIGH: '#E67E22',
  MEDIUM: '#00AEEF',
  LOW: '#1E8449'
};

export default function ResultsDashboard({ result, onReset }: ResultsDashboardProps) {
  const [activeTab, setActiveTab] = useState<IssueSeverity | 'ALL'>('ALL');
  const [score, setScore] = useState(0);
  const [isExporting, setIsExporting] = useState(false);
  const [completedItems, setCompletedItems] = useState<Set<string>>(new Set());
  const dashboardRef = useRef<HTMLDivElement>(null);

  const toggleItem = (id: string) => {
    setCompletedItems(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleExportPDF = async () => {
    if (!dashboardRef.current) return;

    try {
      setIsExporting(true);

      const element = dashboardRef.current;

      // ── 1. Collect every element that clips content ──────────────────────
      // We need to expand: the root el, all overflow-hidden/auto/scroll
      // descendants, and every overflow-clipping ancestor up to <body>.
      type Saved = { el: HTMLElement; height: string; maxHeight: string; overflow: string; overflowY: string };
      const saved: Saved[] = [];

      const expand = (el: HTMLElement) => {
        saved.push({
          el,
          height: el.style.height,
          maxHeight: el.style.maxHeight,
          overflow: el.style.overflow,
          overflowY: el.style.overflowY,
        });
        el.style.height = 'auto';
        el.style.maxHeight = 'none';
        el.style.overflow = 'visible';
        el.style.overflowY = 'visible';
      };

      // Expand the root dashboard element
      expand(element);

      // Expand all descendants that have any overflow clipping
      element.querySelectorAll('*').forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        const cs = window.getComputedStyle(node);
        const ov = cs.overflow + cs.overflowY + cs.overflowX;
        if (/hidden|auto|scroll/.test(ov) || node.style.height || node.style.maxHeight) {
          expand(node);
        }
      });

      // Expand overflow-clipping ancestors (the page scroll wrapper)
      let ancestor = element.parentElement;
      while (ancestor && ancestor !== document.body) {
        const cs = window.getComputedStyle(ancestor);
        if (/hidden|auto|scroll/.test(cs.overflow + cs.overflowY)) {
          expand(ancestor as HTMLElement);
        }
        ancestor = ancestor.parentElement;
      }

      // ── 2. Let the browser reflow with expanded layout ───────────────────
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

      const fullWidth  = element.scrollWidth;
      const fullHeight = element.scrollHeight;

      // ── 3. Capture the full element ──────────────────────────────────────
      const imgData = await htmlToImage.toJpeg(element, {
        quality: 0.98,
        backgroundColor: '#0a0c10',
        pixelRatio: 2,
        width:  fullWidth,
        height: fullHeight,
        style: {
          transform: 'none',
          transformOrigin: 'top left',
          width:  fullWidth  + 'px',
          height: fullHeight + 'px',
        },
        filter: (node) => {
          if (node instanceof HTMLElement && node.dataset.html2canvasIgnore === 'true') return false;
          return true;
        },
      });

      // ── 4. Restore all original styles ───────────────────────────────────
      saved.forEach(({ el, height, maxHeight, overflow, overflowY }) => {
        el.style.height    = height;
        el.style.maxHeight = maxHeight;
        el.style.overflow  = overflow;
        el.style.overflowY = overflowY;
      });

      // ── 5. Build multi-page PDF ───────────────────────────────────────────
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();

      const imgProps  = pdf.getImageProperties(imgData);
      // Scale image to fit page width; total PDF height in mm
      const totalPdfH = (imgProps.height * pageW) / imgProps.width;

      let remaining = totalPdfH;
      let yOffset   = 0;        // position on the image (mm, from top)

      while (remaining > 0) {
        // Clip the rendered area: place image so current page shows the right slice
        pdf.addImage(imgData, 'JPEG', 0, -yOffset, pageW, totalPdfH);
        remaining -= pageH;
        if (remaining > 0) {
          yOffset += pageH;
          pdf.addPage();
        }
      }

      pdf.save('BC_Migration_Risk_Assessment.pdf');
    } catch (error) {
      console.error('Failed to generate PDF:', error);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  useEffect(() => {
    // Animate score from 0 to final
    const duration = 2000;
    const steps = 60;
    const stepTime = duration / steps;
    const increment = result.score / steps;
    
    let current = 0;
    const timer = setInterval(() => {
      current += increment;
      if (current >= result.score) {
        setScore(result.score);
        clearInterval(timer);
      } else {
        setScore(Math.floor(current));
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, [result.score]);

  const filteredIssues = activeTab === 'ALL' 
    ? result.issues 
    : result.issues.filter(i => i.severity === activeTab);

  const counts = {
    ALL: result.issues.length,
    CRITICAL: result.issues.filter(i => i.severity === 'CRITICAL').length,
    HIGH: result.issues.filter(i => i.severity === 'HIGH').length,
    MEDIUM: result.issues.filter(i => i.severity === 'MEDIUM').length,
    LOW: result.issues.filter(i => i.severity === 'LOW').length,
  };

  const scoreColor = SEVERITY_HEX[result.level];
  const circumference = 2 * Math.PI * 120;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <motion.div 
      ref={dashboardRef}
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, staggerChildren: 0.1 }}
      className="w-full max-w-7xl mx-auto px-4 py-8 space-y-8"
    >
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4" data-html2canvas-ignore="true">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Migration Risk Assessment</h1>
          <p className="text-muted mt-1">Analysis complete. Review findings below.</p>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={handleExportPDF}
            disabled={isExporting}
            className="flex items-center gap-2 px-4 py-2 bg-surface border border-border hover:bg-border rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} 
            {isExporting ? 'Exporting...' : 'Export PDF'}
          </button>
          <button 
            onClick={onReset}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white hover:bg-primary/90 rounded-lg font-medium transition-colors shadow-[0_0_15px_rgba(29,111,216,0.3)]"
          >
            <RefreshCw className="w-4 h-4" /> Analyze Another File
          </button>
        </div>
      </div>

      {/* Title for PDF only (hidden in UI) */}
      <div className="hidden print-title mb-8">
        <h1 className="text-3xl font-bold tracking-tight text-white">Migration Risk Assessment</h1>
        <p className="text-muted mt-1">Generated by BCReadiness</p>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {([
          { label: 'Critical', count: counts.CRITICAL, color: 'text-danger',  border: 'border-danger/25',  bar: 'bg-danger'  },
          { label: 'High',     count: counts.HIGH,     color: 'text-warning', border: 'border-warning/25', bar: 'bg-warning' },
          { label: 'Medium',   count: counts.MEDIUM,   color: 'text-accent',  border: 'border-accent/25',  bar: 'bg-accent'  },
          { label: 'Low',      count: counts.LOW,      color: 'text-success', border: 'border-success/25', bar: 'bg-success' },
        ] as const).map((stat, i) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 * i }}
            className={`bg-surface border ${stat.border} rounded-xl p-5 flex flex-col items-center text-center relative overflow-hidden`}
          >
            <span className={`text-4xl font-bold tabular-nums ${stat.color}`}>{stat.count}</span>
            <span className="text-xs font-semibold uppercase tracking-widest text-muted mt-1.5">{stat.label}</span>
            <div className={`absolute inset-x-0 bottom-0 h-0.5 ${stat.bar} opacity-50`} />
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Score & Verdict */}
        <div className="lg:col-span-1 space-y-8">
          {/* Score Card */}
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-surface border border-border rounded-2xl p-8 flex flex-col items-center justify-center relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-50"></div>
            
            <h2 className="text-xl font-semibold mb-8 self-start w-full">Overall Risk Score</h2>
            
            <div className="relative w-64 h-64 flex items-center justify-center mb-6">
              {/* Background Ring */}
              <svg className="absolute inset-0 w-full h-full transform -rotate-90">
                <circle
                  cx="128"
                  cy="128"
                  r="120"
                  stroke="currentColor"
                  strokeWidth="12"
                  fill="transparent"
                  className="text-border"
                />
                {/* Animated Progress Ring */}
                <motion.circle
                  cx="128"
                  cy="128"
                  r="120"
                  stroke={scoreColor}
                  strokeWidth="12"
                  fill="transparent"
                  strokeLinecap="round"
                  initial={{ strokeDashoffset: circumference }}
                  animate={{ strokeDashoffset }}
                  transition={{ duration: 2, ease: "easeOut" }}
                  style={{ strokeDasharray: circumference }}
                />
              </svg>
              
              <div className="flex flex-col items-center justify-center text-center z-10">
                <span className="text-6xl font-bold tracking-tighter tabular-nums" style={{ color: scoreColor }}>
                  {score}
                </span>
                <span className="text-muted text-sm uppercase tracking-widest mt-1">Out of 100</span>
              </div>
            </div>

            <div className={`px-6 py-2 rounded-full border font-bold tracking-widest uppercase text-sm ${SEVERITY_COLORS[result.level]}`}>
              {result.level} RISK
            </div>
          </motion.div>

          {/* Verdict Card */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className={`bg-surface border-l-4 rounded-r-2xl p-6 ${result.verdict.ready ? 'border-l-success' : 'border-l-danger'}`}
          >
            <div className="flex items-start gap-4">
              {result.verdict.ready ? (
                <CheckCircle className="w-8 h-8 text-success shrink-0" />
              ) : (
                <ShieldAlert className="w-8 h-8 text-danger shrink-0" />
              )}
              <div>
                <h3 className="text-lg font-bold mb-2">
                  {result.verdict.ready ? 'Ready for Migration' : 'Migration Blocked'}
                </h3>
                <p className="text-sm text-muted mb-4 leading-relaxed">
                  {result.verdict.biggestRisk}
                </p>
                <div className="bg-[#0a0c10] p-3 rounded-lg border border-border">
                  <span className="text-xs font-bold uppercase text-primary mb-1 block">Immediate Action</span>
                  <span className="text-sm">{result.verdict.firstStep}</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Right Column: Issues & Checklist */}
        <div className="lg:col-span-2 space-y-8">
          
          {/* Issues Table */}
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-surface border border-border rounded-2xl overflow-hidden flex flex-col h-[500px] pdf-expandable"
          >
            <div className="p-6 border-b border-border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <div className="flex items-center gap-2">
                <FileWarning className="w-5 h-5 text-primary" />
                <h2 className="text-xl font-semibold">Detected Issues</h2>
              </div>
              
              <div className="flex flex-wrap gap-2">
                {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map(tab => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                      activeTab === tab 
                        ? 'bg-border text-text' 
                        : 'text-muted hover:bg-border/50'
                    }`}
                  >
                    {tab} ({counts[tab]})
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-0">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-surface/95 backdrop-blur z-10 border-b border-border text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-6 py-4 font-medium">Issue</th>
                    <th className="px-6 py-4 font-medium">Affected Records</th>
                    <th className="px-6 py-4 font-medium">BC Impact</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  <AnimatePresence mode="popLayout">
                    {filteredIssues.map((issue) => (
                      <motion.tr 
                        key={issue.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="group hover:bg-border/30 transition-colors"
                      >
                        <td className="px-6 py-4 align-top">
                          <div className="flex items-start gap-3">
                            <div className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                              issue.severity === 'CRITICAL' ? 'bg-danger' :
                              issue.severity === 'HIGH' ? 'bg-warning' :
                              issue.severity === 'MEDIUM' ? 'bg-accent' : 'bg-success'
                            }`} />
                            <div>
                              <div className="font-medium text-sm mb-1">{issue.name}</div>
                              <div className={`text-[10px] font-bold px-2 py-0.5 rounded inline-block ${SEVERITY_COLORS[issue.severity]}`}>
                                {issue.severity}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 align-top">
                          <div className="flex flex-wrap gap-1.5">
                            {issue.affectedRecords.slice(0, 3).map(rec => (
                              <span key={rec} className="font-mono text-xs bg-[#0a0c10] border border-border px-1.5 py-0.5 rounded text-muted group-hover:text-text transition-colors">
                                {rec}
                              </span>
                            ))}
                            {issue.affectedRecords.length > 3 && (
                              <span className="font-mono text-xs text-muted px-1.5 py-0.5">
                                +{issue.affectedRecords.length - 3} more
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 align-top text-sm text-muted group-hover:text-text transition-colors">
                          {issue.impact}
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                  {filteredIssues.length === 0 && (
                    <tr>
                      <td colSpan={3} className="px-6 py-12 text-center text-muted">
                        No issues found for this severity level.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </motion.div>

        </div>
      </div>

      {/* Bottom Row: Checklist & Strategy */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Checklist */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-surface border border-border rounded-2xl p-6"
        >
          <div className="flex items-center justify-between gap-2 mb-6">
            <div className="flex items-center gap-2">
              <ListTodo className="w-5 h-5 text-accent" />
              <h2 className="text-xl font-semibold">Remediation Checklist</h2>
            </div>
            <span className="text-xs font-mono text-muted">
              {completedItems.size}/{result.checklist.length} done
            </span>
          </div>

          {/* Progress bar */}
          <div className="w-full h-1 bg-border rounded-full overflow-hidden mb-6">
            <motion.div
              className="h-full bg-gradient-to-r from-accent to-success rounded-full"
              animate={{ width: `${(completedItems.size / (result.checklist.length || 1)) * 100}%` }}
              transition={{ duration: 0.4, ease: 'easeOut' }}
            />
          </div>

          <div className="space-y-3">
            {result.checklist.map((item) => {
              const done = completedItems.has(item.id);
              return (
                <div
                  key={item.id}
                  onClick={() => toggleItem(item.id)}
                  className={`flex items-start gap-4 p-4 rounded-xl border transition-all duration-200 cursor-pointer group ${
                    done
                      ? 'border-success/20 bg-success/5 opacity-60'
                      : 'border-border bg-[#0a0c10] hover:border-accent/30 hover:bg-surface'
                  }`}
                >
                  {/* Checkbox */}
                  <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 transition-all ${
                    done ? 'border-success bg-success' : 'border-muted group-hover:border-accent'
                  }`}>
                    {done && (
                      <motion.svg initial={{ scale: 0 }} animate={{ scale: 1 }} className="w-3 h-3 text-white" viewBox="0 0 12 12" fill="none">
                        <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </motion.svg>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium mb-1.5 transition-colors ${
                      done ? 'line-through text-muted' : 'text-text'
                    }`}>{item.action}</p>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span className="text-muted flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                        {item.owner}
                      </span>
                      <span className="text-muted border-l border-border pl-3">
                        Effort: <span className={item.effort === 'High' ? 'text-warning' : 'text-text'}>{item.effort}</span>
                      </span>
                      {item.blocksMigration && (
                        <span className="text-danger border-l border-border pl-3 font-bold flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> Blocker
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Strategy */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="bg-surface border border-border rounded-2xl p-6"
        >
          <div className="flex items-center gap-2 mb-6">
            <TrendingUp className="w-5 h-5 text-success" />
            <h2 className="text-xl font-semibold">Migration Strategy</h2>
          </div>
          
          <div className="relative pl-6 space-y-8 before:absolute before:inset-y-2 before:left-[11px] before:w-0.5 before:bg-border">
            {result.strategy.map((phase, idx) => (
              <div key={phase.name} className="relative">
                <div className={`absolute -left-[31px] top-1 w-4 h-4 rounded-full border-4 border-surface ${
                  phase.color === 'red' ? 'bg-danger' :
                  phase.color === 'blue' ? 'bg-primary' : 'bg-success'
                }`} />
                <div className="bg-[#0a0c10] border border-border rounded-xl p-4 ml-4">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-bold text-sm">{phase.name}</h3>
                    <span className="text-xs font-mono text-muted bg-surface px-2 py-1 rounded">
                      {phase.estimatedTime}
                    </span>
                  </div>
                  <p className="text-sm text-muted">{phase.description}</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

      </div>
    </motion.div>
  );
}
