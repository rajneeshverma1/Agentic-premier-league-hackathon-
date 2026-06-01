export interface ScoutingReportData {
  playerName: string;
  location?: string;
  discipline?: string;
  hand?: string;
  calculatedBiometrics?: Record<string, any>;
  engineAnalysis?: Record<string, any>;
  agentOutput?: Record<string, any>;
  numbersOnlyOutput?: Record<string, any>;
  capturedFrameUrl?: string;
  analysisTimestamp?: string;
}
