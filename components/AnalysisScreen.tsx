'use client';

import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Loader2, ScanSearch } from 'lucide-react';

interface AnalysisScreenProps {
  fileName: string;
  onComplete: () => void;
}

const STEPS = [
  { label: 'Parsing data structure…',       duration: 900 },
  { label: 'Running field validation…',      duration: 1100 },
  { label: 'Detecting duplicates & gaps…',   duration: 1000 },
  { label: 'Calculating risk score…',        duration: 900 },
  { label: 'Generating recommendations…',   duration: 1100 },
];

export default function AnalysisScreen({ fileName, onComplete }: AnalysisScreenProps) {
  const [currentStep, setCurrentStep] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let isMounted = true;

    const runAnimation = async () => {
      for (let i = 0; i < STEPS.length; i++) {
        if (!isMounted) return;
        setCurrentStep(i);
        setProgress(Math.round(((i) / STEPS.length) * 100));
        await new Promise(resolve => setTimeout(resolve, STEPS[i].duration));
      }
      if (isMounted) {
        setProgress(100);
        await new Promise(resolve => setTimeout(resolve, 500));
        onComplete();
      }
    };

    runAnimation();
    return () => { isMounted = false; };
  }, [onComplete]);

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.05 }}
      className="flex flex-col items-center justify-center w-full max-w-2xl mx-auto mt-16 px-4"
    >
      {/* Spinner icon */}
      <div className="w-24 h-24 rounded-2xl bg-surface border border-border flex items-center justify-center mb-8 relative shadow-[0_0_40px_rgba(29,111,216,0.15)]">
        <div className="absolute inset-0 rounded-2xl border-t-2 border-primary animate-spin" style={{ animationDuration: '1.5s' }} />
        <ScanSearch className="w-10 h-10 text-primary" />
      </div>

      <h2 className="text-3xl font-bold mb-2 text-center">Analysing Data</h2>
      <p className="text-muted mb-2 text-center font-mono text-sm truncate max-w-xs">{fileName}</p>

      {/* Progress bar */}
      <div className="w-full max-w-sm mb-10">
        <div className="flex justify-between text-xs font-mono text-muted mb-2">
          <span>Progress</span>
          <span>{progress}%</span>
        </div>
        <div className="w-full h-1.5 bg-border rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-primary to-accent rounded-full"
            initial={{ width: '0%' }}
            animate={{ width: `${progress}%` }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
          />
        </div>
      </div>

      {/* Steps card */}
      <div className="w-full bg-surface border border-border rounded-2xl p-8 space-y-5">
        {STEPS.map((step, index) => {
          const isCompleted = index < currentStep;
          const isActive = index === currentStep;

          return (
            <div key={step.label} className="flex items-center gap-4">
              <div className="w-8 h-8 shrink-0 flex items-center justify-center">
                {isCompleted ? (
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} className="text-success">
                    <CheckCircle2 className="w-6 h-6" />
                  </motion.div>
                ) : isActive ? (
                  <Loader2 className="w-6 h-6 text-primary animate-spin" />
                ) : (
                  <div className="w-3 h-3 rounded-full bg-border" />
                )}
              </div>
              <span className={`text-base font-medium transition-colors duration-300 ${
                isCompleted ? 'text-text' : isActive ? 'text-primary' : 'text-muted'
              }`}>
                {step.label}
              </span>
              {isActive && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: [0, 1, 0] }}
                  transition={{ repeat: Infinity, duration: 1.2 }}
                  className="ml-auto text-xs font-mono text-primary"
                >
                  running
                </motion.span>
              )}
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}
