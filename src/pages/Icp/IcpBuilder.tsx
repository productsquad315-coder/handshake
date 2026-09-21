import { useToast } from '@/contexts/ToastContext';
import { useState } from 'react';
import { useIcpDraft } from '@/hooks/useIcpDraft';
import { ProgressIndicator } from '@/components/ui/ProgressIndicator';
import { DefinitionStep, HardFiltersStep, GeographyStep, ScoringRubricStep, EvidenceStep, SearchSpecStep, PreviewStep, ReviewStep } from './BuilderSteps';
import { Button } from '@/components/ui/Button';

interface IcpBuilderProps {
  onClose: (saved: boolean) => void;
}

export function IcpBuilder({ onClose }: IcpBuilderProps) {
  const { showToast } = useToast();
  const { data, updateData, publishData, saveStatus, isInitializing } = useIcpDraft();
  const [currentStep, setCurrentStep] = useState(0);
  const [error, setError] = useState<string | null>(null);

  if (isInitializing || !data) {
    return <div className="p-8 text-content-muted">Initializing builder...</div>;
  }

  const validateStep = (step: number) => {
    setError(null);
    if (step === 0) {
      if (!data.name?.trim()) return 'Segment name is required.';
    }
    if (step === 1) {
      if (!data.hardFilters || data.hardFilters.length < 3) return 'You must define at least 3 hard filters.';
    }
    if (step === 5) {
      if (!data.searchSpecification?.trim()) return 'Please provide search instructions for the sourcing agent.';
    }
    return null;
  };

  const handleNext = async () => {
    if (currentStep === 7) {
      // Final save
      const isUpdate = !!data.id;
      const result = await publishData();
      if (result.success) {
        showToast(isUpdate ? 'ICP segment updated successfully' : 'ICP segment created successfully', 'success');
        onClose(true);
      } else {
        setError('Cannot save: ' + result.errors?.join(', '));
      }
      return;
    }
    
    const err = validateStep(currentStep);
    if (err) {
      setError(err);
      return;
    }
    
    setCurrentStep(prev => prev + 1);
    window.scrollTo(0, 0);
  };

  const handlePrev = () => {
    if (currentStep > 0) setCurrentStep(prev => prev - 1);
  };

  const steps = [DefinitionStep, HardFiltersStep, GeographyStep, ScoringRubricStep, EvidenceStep, SearchSpecStep, PreviewStep, ReviewStep];
  const CurrentStepComponent = steps[currentStep];

  return (
    <div className="flex flex-col h-full bg-app">
      <div className="flex-none px-8 py-6 border-b border-border bg-surface flex justify-between items-center sticky top-0 z-20">
        <div className="flex items-center gap-6">
          <Button variant="tertiary" onClick={() => onClose(false)} className="text-small px-0 hover:bg-transparent">
            ← Cancel
          </Button>
          <div className="h-4 w-px bg-border" />
          <h1 className="text-section font-medium text-content">Create ICP Segment</h1>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-metadata text-content-tertiary">{saveStatus}</span>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 overflow-y-auto pt-12 pb-32 px-8">
          <div className="max-w-2xl mx-auto">
            <ProgressIndicator 
              currentStep={currentStep} 
              onStepClick={setCurrentStep}
              steps={['Definition', 'Hard Filters', 'Geography', 'Scoring', 'Evidence', 'Sourcing', 'Preview', 'Review']} 
            />
            
            <div className="mt-12">
              <CurrentStepComponent 
                data={data} 
                updateData={updateData} 
                onNext={handleNext} 
                onPrev={handlePrev} 
                error={error} 
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
