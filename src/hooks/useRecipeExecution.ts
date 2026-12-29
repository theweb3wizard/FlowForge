'use client';

import { useCallback, useState } from 'react';
import type { ExecutionStatus,StepResult,StepStatus } from '@/types/execution';
import type { SupportedChain } from '@/types/chain';
import type { RecipeWithSteps } from '@/types/recipe';

/**
 * Public beta has no transaction sender. The predecessor logged results only
 * after receipts, and blindly resumed failed or timed-out steps. Rather than
 * risk broadcasting a duplicate or relying on the predecessor's mock auth,
 * its runner is deliberately unavailable. The original source remains in
 * history. See docs/LEGACY-RECOVERY.md before designing any future sender.
 */
export function useRecipeExecution(_recipe: RecipeWithSteps,_chain: SupportedChain,_resumeFrom?: number) {
  const [executionStatus,setExecutionStatus]=useState<ExecutionStatus>('pending');
  const [error,setError]=useState<string|null>(null);
  const executeRecipe=useCallback(async()=>{
    setError('Legacy transaction execution is disabled. Reconcile any submitted hash or unknown wallet request using a trusted RPC before retrying outside FlowForge.');
    setExecutionStatus('failed');
  },[]);
  const cancelExecution=useCallback(()=>{},[]);
  return {executeRecipe,cancelExecution,isRunning:false,currentStepOrder:null,
    stepStatuses:{} as Record<number,StepStatus>,completedResults:[] as StepResult[],
    executionStatus,executionId:null,error};
}
