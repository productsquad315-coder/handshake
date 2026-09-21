import React from 'react';
import { cn } from '@/lib/utils';
import { Check } from 'lucide-react';

const DEFAULT_STEPS = [
  'Business', 'Offer', 'Outcomes', 'Proof', 
  'Positioning', 'Voice', 'Qualifiers', 'Call', 'Review'
];

interface ProgressIndicatorProps {
  currentStep: number;
  onStepClick?: (step: number) => void;
  steps?: string[];
}

export function ProgressIndicator({ currentStep, onStepClick, steps = DEFAULT_STEPS }: ProgressIndicatorProps) {
  return (
    <div className="flex items-center gap-1 overflow-x-auto pb-4 no-scrollbar border-b border-border mb-8">
      {steps.map((step, index) => {
        const isCompleted = index < currentStep;
        const isActive = index === currentStep;
        const isClickable = !!onStepClick && index <= currentStep;

        return (
          <React.Fragment key={step}>
            <button
              onClick={() => isClickable && onStepClick(index)}
              disabled={!isClickable}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-md text-small transition-colors whitespace-nowrap",
                isActive ? "bg-surface-secondary text-content font-medium" :
                isCompleted ? "text-content-muted hover:bg-surface-hover hover:text-content cursor-pointer" :
                "text-content-tertiary cursor-not-allowed"
              )}
            >
              {isCompleted && !isActive ? <Check className="w-3.5 h-3.5" /> : null}
              {step}
            </button>
            {index < steps.length - 1 && (
              <div className="w-4 h-[1px] bg-border flex-shrink-0" />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
