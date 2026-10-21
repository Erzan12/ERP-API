import { EvaluationMonitoringStatus } from '@prisma/client';

export function computeEvaluationMonitoringStatus(evaluation: {
  date_evaluated?: Date | null;
  scheduled_evaluation_date?: Date | null;
  // is_reviewed?: boolean | null;
  recommendation?: unknown | null;
  attachmentCount: number; 
}): EvaluationMonitoringStatus {
  const isComplete =
    !!evaluation.date_evaluated &&
    !!evaluation.recommendation &&
    evaluation.attachmentCount > 0;

  if (isComplete) {
    return EvaluationMonitoringStatus.completed;
  }

  if (
    evaluation.scheduled_evaluation_date &&
    evaluation.scheduled_evaluation_date < new Date()
  ) {
    return EvaluationMonitoringStatus.overdue;
  }
  return EvaluationMonitoringStatus.pending;
}