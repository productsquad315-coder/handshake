import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useBrandProfileDraft } from '@/hooks/useBrandProfileDraft';
import { ProgressIndicator } from '@/components/ui/ProgressIndicator';
import { LiveSnapshot } from './LiveSnapshot';
import { calculateCompleteness } from '@/lib/completeness';
import { useProfileStatus } from '@/hooks/useProfileStatus';
import { Button } from '@/components/ui/Button';
import { brandProfileService } from '@/services';

// Import Steps
import { BusinessStep, OfferStep, OutcomesStep, ProofStep } from './Steps1';
import { PositioningStep, VoiceStep, QualifiersStep, CallStep, ReviewStep } from './Steps2';

export function BrandIntake() {
  const { data, updateData, publishData, saveStatus, isInitializing } = useBrandProfileDraft();
  const [currentStep, setCurrentStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();
  const profileStatus = useProfileStatus();
  const [isEditing, setIsEditing] = useState(false);

  if (isInitializing || !data || profileStatus === null) {

    return <div className="p-8 text-content-muted">Loading...</div>;
  }

  const validateStep = (step: number) => {
    setError(null);
    if (step === 0) {
      if (!data.company?.name?.trim()) return 'Please provide a company name.';
      if (!data.company?.type?.trim()) return 'Please select a business type.';
      if (!data.company?.description?.trim()) return 'Please provide a one-line description.';
      if (data.company?.website?.trim() && !/^https?:\/\/.*/.test(data.company.website)) {
        return 'Please provide a valid URL starting with http:// or https://';
      }
    }
    if (step === 1) {
      if (!data.offer?.name?.trim()) return 'Please provide an offer name.';
      if (!data.offer?.description?.trim()) return 'Please provide an offer description.';
    }
    if (step === 2) {
      if (!data.outcomes?.primary?.trim()) return 'Please select a primary outcome.';
    }
    if (step === 4) {
      if (!data.positioning?.category?.trim()) return 'Please provide a category.';
      const diffs = (data.positioning?.differentiators || []).filter(d => !!d.trim());
      if (diffs.length < 3) return 'Please provide 3 differentiators.';
    }
    if (step === 5) {
      if (data.voice?.formality === undefined) return 'Please select a formality level.';
      if (data.voice?.emojiPolicy === undefined) return 'Please select an emoji policy.';
    }
    if (step === 7) {
      if (!data.call?.name?.trim()) return 'Please provide a discovery call name.';
      if (data.call?.bookingUrl?.trim() && !/^https?:\/\/.*/.test(data.call.bookingUrl)) {
        return 'Please provide a valid URL for the booking link.';
      }
    }
    return null;
  };

  const handleNext = async () => {
    if (currentStep === 8) {
      // Final save
      const result = await publishData();
      if (result.success) {
        navigate('/icp');
      } else {
        setError('Cannot save. Missing required fields: ' + result.errors?.join(', '));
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

  const handleSaveAndExit = async () => {
    if (data) {
      await brandProfileService.saveDraft(data);
    }
    navigate('/overview');
  };

  const { percentage: completeness } = calculateCompleteness(data);

  const steps = [
    BusinessStep, OfferStep, OutcomesStep, ProofStep, 
    PositioningStep, VoiceStep, QualifiersStep, CallStep, ReviewStep
  ];
  const CurrentStepComponent = steps[currentStep];

  if (profileStatus.isComplete && !isEditing) {
    return (
      <div className="flex flex-col h-full bg-surface min-h-screen">
        <header className="px-8 py-4 border-b border-border flex items-center justify-between sticky top-0 bg-surface/80 backdrop-blur-md z-20">
          <div className="flex flex-col">
            <span className="text-section font-medium tracking-tight">Brand Profile</span>
            <span className="text-metadata text-content-muted">Your active configuration for Handshake outbound.</span>
          </div>
          <Button onClick={() => setIsEditing(true)}>Edit Brand Profile</Button>
        </header>
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-8 py-8 flex justify-center">
          <div className="w-full max-w-xl">
            <LiveSnapshot data={data} completeness={completeness} />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-surface min-h-screen">
      {/* Top Header */}
      <header className="px-8 py-4 border-b border-border flex items-center justify-between sticky top-0 bg-surface/80 backdrop-blur-md z-20">
        <div className="flex flex-col">
          <span className="text-section font-medium tracking-tight">Tell Handshake about your business</span>
          <span className="text-metadata text-content-muted">This takes about 15 minutes. You only need to do this once.</span>
        </div>
        <div className="text-small text-content-muted flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-semantic-success" />
          {saveStatus}
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-8 py-8 flex gap-12">
        <div className="flex-1 max-w-3xl flex flex-col">
          <ProgressIndicator 
            currentStep={currentStep} 
            onStepClick={(step) => {
              if (step < currentStep) setCurrentStep(step);
            }} 
          />
          <div className="flex-1 relative">
            <CurrentStepComponent 
              data={data} 
              updateData={updateData} 
              onNext={handleNext} 
              onPrev={handlePrev} 
              onSaveAndExit={handleSaveAndExit}
              error={error}
            />
          </div>
        </div>

        {/* Live Snapshot Panel */}
        <div className="w-[320px] flex-shrink-0 hidden lg:block">
          <LiveSnapshot data={data} completeness={completeness} />
        </div>
      </main>
    </div>
  );
}
