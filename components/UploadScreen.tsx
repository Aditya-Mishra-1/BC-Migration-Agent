'use client';

import { useState, useRef } from 'react';
import { motion } from 'motion/react';
import { UploadCloud, FileSpreadsheet, Zap, AlertCircle, Users, Package, BookOpen, ShieldCheck } from 'lucide-react';

interface UploadScreenProps {
  onUpload: (file: File) => void;
  onSampleData: () => void;
}

const DETECTS = [
  { icon: ShieldCheck, label: 'Posting Groups' },
  { icon: Users,       label: 'Duplicate Records' },
  { icon: Package,     label: 'Missing Fields' },
  { icon: BookOpen,    label: 'Balances & VAT' },
];

export default function UploadScreen({ onUpload, onSampleData }: UploadScreenProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    setError(null);
    const files = e.dataTransfer.files;
    if (files.length > 0) validateAndUpload(files[0]);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    if (e.target.files && e.target.files.length > 0) validateAndUpload(e.target.files[0]);
  };

  const validateAndUpload = (file: File) => {
    const validTypes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ];
    if (!validTypes.includes(file.type) && !file.name.endsWith('.csv') && !file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      setError('Please upload a valid CSV or Excel file (.csv, .xlsx, .xls).');
      return;
    }
    if (file.size === 0) {
      setError('The uploaded file is empty. Please check the file and try again.');
      return;
    }
    onUpload(file);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -24 }}
      className="flex flex-col items-center justify-center w-full max-w-3xl mx-auto mt-8 px-4"
    >
      {/* Hero */}
      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-bold uppercase tracking-widest mb-5">
          <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
          AI-Powered · Business Central
        </div>
        <h1 className="text-4xl md:text-5xl font-bold mb-4 tracking-tight leading-[1.1]">
          Data Health{' '}
          <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
            Check
          </span>
        </h1>
        <p className="text-muted text-lg max-w-xl mx-auto text-balance leading-relaxed">
          Upload your legacy ERP export and get an instant risk assessment — issues, a remediation checklist, and a migration strategy in seconds.
        </p>

        {/* Feature detect chips */}
        <div className="flex flex-wrap justify-center gap-2 mt-6">
          {DETECTS.map(({ icon: Icon, label }) => (
            <span key={label} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface border border-border text-xs font-medium text-muted">
              <Icon className="w-3.5 h-3.5 text-accent" />
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* Error */}
      {error && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full mb-6 p-4 bg-danger/10 border border-danger/30 rounded-xl flex items-start gap-3 text-danger"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="text-sm font-medium">{error}</p>
        </motion.div>
      )}

      {/* Drop Zone */}
      <div
        className={`w-full rounded-2xl border-2 border-dashed transition-all duration-300 flex flex-col items-center justify-center cursor-pointer relative overflow-hidden
          ${isDragging
            ? 'border-primary bg-primary/5 scale-[1.02] shadow-[0_0_40px_rgba(29,111,216,0.2)]'
            : 'border-border bg-surface/50 backdrop-blur-sm hover:border-primary/40 hover:bg-surface hover:shadow-[0_0_30px_rgba(29,111,216,0.1)]'
          }`}
        style={{ padding: '3.5rem 2rem' }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
      >
        {/* Subtle animated background glow when dragging */}
        {isDragging && (
          <div className="absolute inset-0 pointer-events-none bg-gradient-to-br from-primary/5 via-transparent to-accent/5" />
        )}

        <input
          type="file"
          ref={fileInputRef}
          className="hidden"
          accept=".csv,.xlsx,.xls"
          onChange={handleFileSelect}
        />

        <motion.div
          animate={isDragging ? { scale: 1.1 } : { scale: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          className="w-20 h-20 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mb-5"
        >
          <UploadCloud className={`w-10 h-10 transition-colors ${isDragging ? 'text-primary' : 'text-primary/70'}`} />
        </motion.div>

        <h3 className="text-xl font-semibold mb-2">
          {isDragging ? 'Drop to analyse' : 'Drag & drop your export file'}
        </h3>
        <p className="text-muted text-sm mb-6 text-center max-w-xs">
          Vendors, Customers, Items, or Chart of Accounts
        </p>

        {/* Format badges */}
        <div className="flex items-center gap-2 mb-6">
          {['.csv', '.xlsx', '.xls'].map(ext => (
            <span key={ext} className="px-2.5 py-1 rounded-md bg-[#0a0c10] border border-border text-xs font-mono text-muted">
              {ext}
            </span>
          ))}
        </div>

        <button className="px-5 py-2.5 bg-primary/10 hover:bg-primary/20 border border-primary/30 text-primary rounded-lg font-semibold text-sm transition-all">
          Browse Files
        </button>
      </div>

      {/* Divider */}
      <div className="mt-10 flex items-center gap-4 w-full">
        <div className="h-px bg-border flex-1" />
        <span className="text-muted text-xs font-semibold uppercase tracking-widest">or try a demo</span>
        <div className="h-px bg-border flex-1" />
      </div>

      {/* Sample data button */}
      <div className="mt-6">
        <button
          onClick={onSampleData}
          className="group flex items-center gap-3 px-6 py-3.5 bg-surface border border-border hover:border-accent/40 rounded-2xl transition-all duration-300 hover:shadow-[0_0_24px_rgba(0,174,239,0.12)]"
        >
          <div className="w-9 h-9 rounded-xl bg-accent/10 flex items-center justify-center group-hover:bg-accent/20 transition-colors">
            <Zap className="w-5 h-5 text-accent" />
          </div>
          <div className="text-left">
            <div className="font-semibold text-sm">Run with sample vendor data</div>
            <div className="text-xs text-muted mt-0.5">Instant demo — no file needed</div>
          </div>
          <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-accent/10 text-accent font-mono border border-accent/20">Demo</span>
        </button>
      </div>
    </motion.div>
  );
}
