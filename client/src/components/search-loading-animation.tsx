import { useEffect, useState } from 'react';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Plane, Globe, Search, MapPin, Clock, Users } from 'lucide-react';

interface LoadingStep {
  id: number;
  title: string;
  description: string;
  icon: React.ReactNode;
  duration: number;
  completed: boolean;
}

interface SearchLoadingAnimationProps {
  showingAnimation?: boolean;
  progressData?: {
    currentBatch?: number;
    totalBatches?: number;
    loadedDestinations?: number;
    totalDestinations?: number;
  };
}

export function SearchLoadingAnimation({ showingAnimation = true, progressData }: SearchLoadingAnimationProps) {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);

  const loadingSteps: LoadingStep[] = [
    {
      id: 1,
      title: "Analyzing Departure Cities",
      description: "Processing your departure locations and finding airport codes",
      icon: <MapPin className="w-5 h-5" />,
      duration: 2000,
      completed: false
    },
    {
      id: 2,
      title: "Searching Flight Networks",
      description: "Scanning 400+ airlines for available routes",
      icon: <Plane className="w-5 h-5" />,
      duration: 3000,
      completed: false
    },
    {
      id: 3,
      title: "Finding Intersections",
      description: "Identifying destinations accessible from all departure points",
      icon: <Globe className="w-5 h-5" />,
      duration: 2500,
      completed: false
    },
    {
      id: 4,
      title: "Checking Availability",
      description: "Verifying flight schedules and hotel availability",
      icon: <Clock className="w-5 h-5" />,
      duration: 2000,
      completed: false
    },
    {
      id: 5,
      title: "Loading More Destinations",
      description: progressData?.currentBatch && progressData?.totalBatches 
        ? `Loading batch ${progressData.currentBatch} of ${progressData.totalBatches}`
        : "Loading additional destination options",
      icon: <Users className="w-5 h-5" />,
      duration: 1500,
      completed: false
    }
  ];

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    let progressInterval: NodeJS.Timeout;

    // Update progress based on external progress data
    if (progressData?.currentBatch && progressData?.totalBatches) {
      const batchProgress = (progressData.currentBatch / progressData.totalBatches) * 100;
      setProgress(Math.min(batchProgress, 95));
    }

    const processStep = (stepIndex: number) => {
      if (stepIndex >= loadingSteps.length) {
        setProgress(100);
        return;
      }

      const step = loadingSteps[stepIndex];
      setCurrentStepIndex(stepIndex);

      // Animate progress for current step
      let stepProgress = 0;
      const stepIncrement = 100 / (step.duration / 50);
      
      progressInterval = setInterval(() => {
        stepProgress += stepIncrement;
        const totalProgress = (stepIndex * 20) + (stepProgress * 0.2);
        setProgress(Math.min(totalProgress, 100));
        
        if (stepProgress >= 100) {
          clearInterval(progressInterval);
          setCompletedSteps(prev => [...prev, step.id]);
          
          timeoutId = setTimeout(() => {
            processStep(stepIndex + 1);
          }, 200);
        }
      }, 50);
    };

    processStep(0);

    return () => {
      clearTimeout(timeoutId);
      clearInterval(progressInterval);
    };
  }, []);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Material Design Progress Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-6 rounded-xl text-white">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold">
            Search Progress
          </h3>
          <Badge variant="secondary" className="bg-white/20 text-white border-white/30">
            {Math.round(progress)}% Complete
          </Badge>
        </div>
        <div className="bg-white/20 p-2 rounded-lg backdrop-blur-sm">
          <Progress 
            value={progress} 
            className="h-3 bg-white/30"
            style={{ 
              '--progress-background': 'rgb(255 255 255 / 0.3)',
              '--progress-foreground': 'rgb(255 255 255 / 0.9)'
            } as React.CSSProperties}
          />
        </div>
      </div>

      {/* Material Design Animated Steps */}
      <div className="space-y-3">
        {loadingSteps.map((step, index) => (
          <div
            key={step.id}
            className={`flex items-center space-x-4 p-4 rounded-xl border transition-all duration-500 ${
              index === currentStepIndex
                ? 'border-blue-500 bg-blue-50 shadow-lg shadow-blue-500/20 scale-105'
                : completedSteps.includes(step.id)
                ? 'border-green-500 bg-green-50 shadow-md shadow-green-500/20'
                : 'border-gray-200 bg-white shadow-sm'
            }`}
          >
            <div
              className={`relative w-12 h-12 rounded-full flex items-center justify-center transition-all duration-500 ${
                index === currentStepIndex
                  ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30'
                  : completedSteps.includes(step.id)
                  ? 'bg-green-500 text-white shadow-lg shadow-green-500/30'
                  : 'bg-gray-300 text-gray-600'
              }`}
            >
              {completedSteps.includes(step.id) ? (
                <div className="w-7 h-7 rounded-full bg-white flex items-center justify-center">
                  <div className="w-4 h-4 bg-green-500 rounded-full" />
                </div>
              ) : (
                step.icon
              )}
              {/* Material Design Ripple Effect */}
              {index === currentStepIndex && (
                <div className="absolute inset-0 rounded-full bg-blue-500 opacity-20 animate-ping" />
              )}
            </div>
            
            <div className="flex-1">
              <div className={`font-semibold transition-colors duration-300 ${
                index === currentStepIndex ? 'text-blue-600' : 'text-gray-900'
              }`}>
                {step.title}
              </div>
              <div className="text-sm text-gray-600 mt-1">
                {step.description}
              </div>
            </div>
            
            {index === currentStepIndex && (
              <div className="flex items-center space-x-1">
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
                <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Material Design Completion Message */}
      {progress === 100 && (
        <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
          <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-3">
            <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center">
              <div className="w-4 h-4 bg-green-500 rounded-full" />
            </div>
          </div>
          <h4 className="font-semibold text-green-800 mb-1">Search Complete!</h4>
          <p className="text-sm text-green-600">Your travel options are ready</p>
        </div>
      )}

      {/* Search Stats */}
      <div className="grid grid-cols-2 gap-4 mt-8">
        <div className="text-center p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
          <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">400+</div>
          <div className="text-sm text-blue-800 dark:text-blue-200">Airlines Searched</div>
        </div>
        <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
          <div className="text-2xl font-bold text-green-600 dark:text-green-400">150K+</div>
          <div className="text-sm text-green-800 dark:text-green-200">Hotels Available</div>
        </div>
      </div>
    </div>
  );
}