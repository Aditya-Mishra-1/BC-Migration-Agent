export type IssueSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

export interface Issue {
  id: string;
  name: string;
  severity: IssueSeverity;
  affectedRecords: string[];
  impact: string;
}

export interface ChecklistItem {
  id: string;
  action: string;
  owner: 'Finance' | 'Data Team' | 'IT';
  effort: 'Low' | 'Medium' | 'High';
  blocksMigration: boolean;
  completed?: boolean;
}

export interface StrategyPhase {
  name: string;
  description: string;
  estimatedTime: string;
  color: 'red' | 'blue' | 'green';
}

export interface AnalysisResult {
  score: number;
  level: IssueSeverity;
  issues: Issue[];
  checklist: ChecklistItem[];
  strategy: StrategyPhase[];
  verdict: {
    ready: boolean;
    biggestRisk: string;
    firstStep: string;
  };
}

export const MOCK_RESULTS: AnalysisResult = {
  score: 87,
  level: 'CRITICAL',
  issues: [
    {
      id: 'ISS-001',
      name: 'Missing Vendor Posting Groups',
      severity: 'CRITICAL',
      affectedRecords: ['V002', 'V004', 'V008', 'V012'],
      impact: 'Vendor cannot post any transactions — import will fail'
    },
    {
      id: 'ISS-002',
      name: 'Duplicate Vendor Names',
      severity: 'CRITICAL',
      affectedRecords: ['V005', 'V006'],
      impact: 'Data integrity violation — cannot create unique records'
    },
    {
      id: 'ISS-003',
      name: 'Missing Gen. Bus. Posting Groups',
      severity: 'CRITICAL',
      affectedRecords: ['V011', 'V019'],
      impact: 'General ledger integration will fail on posting'
    },
    {
      id: 'ISS-004',
      name: 'Missing Base Unit of Measure',
      severity: 'CRITICAL',
      affectedRecords: ['ITEM-100', 'ITEM-105'],
      impact: 'Inventory cannot be received or sold'
    },
    {
      id: 'ISS-005',
      name: 'Blank VAT Registration Numbers',
      severity: 'HIGH',
      affectedRecords: ['V001', 'V003', 'V009'],
      impact: 'Compliance failure — cannot process tax reporting'
    },
    {
      id: 'ISS-006',
      name: 'Negative Balances',
      severity: 'HIGH',
      affectedRecords: ['V014'],
      impact: 'Financial reconciliation mismatch post-migration'
    },
    {
      id: 'ISS-007',
      name: 'Missing Payment Terms',
      severity: 'HIGH',
      affectedRecords: ['V022', 'V025'],
      impact: 'Due dates will not calculate on invoices'
    },
    {
      id: 'ISS-008',
      name: 'Missing Currency Codes',
      severity: 'MEDIUM',
      affectedRecords: ['V007', 'V010'],
      impact: 'Defaults to LCY — may cause incorrect ledger entries'
    },
    {
      id: 'ISS-009',
      name: 'Inconsistent Capitalisation',
      severity: 'LOW',
      affectedRecords: ['V001', 'V002', 'V003', 'V004', 'V005'],
      impact: 'Poor data presentation in reports and documents'
    }
  ],
  checklist: [
    {
      id: 'CHK-001',
      action: 'Assign Vendor Posting Groups to all active vendors',
      owner: 'Finance',
      effort: 'Medium',
      blocksMigration: true
    },
    {
      id: 'CHK-002',
      action: 'Merge or delete duplicate vendor records',
      owner: 'Data Team',
      effort: 'High',
      blocksMigration: true
    },
    {
      id: 'CHK-003',
      action: 'Update missing VAT Registration Numbers',
      owner: 'Finance',
      effort: 'Medium',
      blocksMigration: false
    },
    {
      id: 'CHK-004',
      action: 'Investigate and clear negative vendor balances',
      owner: 'Finance',
      effort: 'High',
      blocksMigration: false
    },
    {
      id: 'CHK-005',
      action: 'Standardise vendor name formatting',
      owner: 'Data Team',
      effort: 'Low',
      blocksMigration: false
    }
  ],
  strategy: [
    {
      name: 'Phase 1: Remediation',
      description: 'Resolve all critical posting group and duplicate issues.',
      estimatedTime: '2-3 Days',
      color: 'red'
    },
    {
      name: 'Phase 2: Execution',
      description: 'Perform test migration and validate financial balances.',
      estimatedTime: '1 Week',
      color: 'blue'
    },
    {
      name: 'Phase 3: Validation',
      description: 'User acceptance testing and final sign-off.',
      estimatedTime: '2 Days',
      color: 'green'
    }
  ],
  verdict: {
    ready: false,
    biggestRisk: 'Missing posting groups will cause 100% failure on transaction import.',
    firstStep: 'Finance team must immediately map and assign Vendor Posting Groups.'
  }
};
