import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useMicTest } from './callModal/useMicTest';
import { useUnarHireCall } from './callModal/useUnarHireCall';
import CallModalHeader from './callModal/CallModalHeader';
import PrecallView from './callModal/PrecallView';
import LiveCallView from './callModal/LiveCallView';
import { ConnectingView, ScoringView, ErrorView } from './callModal/CallStatusViews';

export default function UnarHireCallModal({
  course,
  isOpen,
  onClose,
  onCompleted,
}) {
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const micTest = useMicTest();
  const call = useUnarHireCall({
    course,
    isOpen,
    onCompleted,
    stopMicTest: micTest.stopMicTest,
  });

  if (!isOpen || !course) return null;

  const handleRequestClose = () => {
    if (call.phase === 'live') {
      setConfirmCloseOpen(true);
      return;
    }
    setConfirmCloseOpen(false);
    call.cleanupMediaAndSocket();
    onClose?.();
  };

  const handleForceClose = () => {
    setConfirmCloseOpen(false);
    call.cleanupMediaAndSocket();
    onClose?.();
  };

  const handleFinishAndScore = () => {
    setConfirmCloseOpen(false);
    call.finalizeAndScoreInterview();
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0B0719]/85 backdrop-blur-md p-3 sm:p-4">
      <div
        className={`relative w-full rounded-3xl bg-[#120D24] text-white border border-white/10 shadow-2xl overflow-hidden transition-all duration-300 ${
          call.phase === 'live' ? 'max-w-5xl' : 'max-w-2xl'
        }`}
      >
        {/* Header + Live 4-Stage Stepper */}
        <CallModalHeader
          courseTitle={course.title}
          phase={call.phase}
          stage={call.stage}
          isPracticeMode={call.isPracticeMode}
          elapsedSeconds={call.elapsedSeconds}
          onClose={handleRequestClose}
        />

        {/* Body */}
        <div className="p-5 sm:p-6">
          {call.phase === 'precall' && (
            <PrecallView
              language={call.language}
              onSelectLanguage={call.setLanguage}
              isPracticeMode={call.isPracticeMode}
              onSelectPracticeMode={call.setIsPracticeMode}
              interviewerStyle={call.interviewerStyle}
              onSelectInterviewerStyle={call.setInterviewerStyle}
              turnMode={call.turnMode}
              onSelectTurnMode={call.handleChangeTurnMode}
              micTest={micTest}
              onStartCall={call.handleStartCall}
            />
          )}

          {call.phase === 'connecting' && <ConnectingView />}

          {call.phase === 'live' && (
            <LiveCallView
              focusWarning={call.focusWarning}
              tabSwitchCount={call.tabSwitchCount}
              onDismissFocusWarning={() => call.setFocusWarning(false)}
              aiSpeaking={call.aiSpeaking}
              aiThinking={call.aiThinking}
              muted={call.muted}
              turnMode={call.turnMode}
              onChangeTurnMode={call.handleChangeTurnMode}
              micLevel={call.micLevel}
              transcript={call.transcript}
              interimText={call.interimText}
              streamingAiText={call.streamingAiText}
              caseCard={call.caseCard}
              onInterruptAi={call.handleInterruptAi}
              onRepeatQuestion={call.handleRepeatQuestion}
              onToggleMute={call.toggleMute}
              onFinishTurn={call.handleFinishTurn}
              onFinalize={call.finalizeAndScoreInterview}
            />
          )}

          {call.phase === 'scoring' && <ScoringView />}

          {call.phase === 'error' && (
            <ErrorView
              errorMessage={call.errorMessage}
              onRetry={() => call.setPhase('precall')}
              onClose={handleForceClose}
            />
          )}
        </div>

        {/* Accidental Close Confirmation Overlay during Live Interview */}
        {confirmCloseOpen && call.phase === 'live' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0B0719]/85 backdrop-blur-sm p-4">
            <div className="w-full max-w-md rounded-2xl bg-[#1A1333] border border-white/15 p-6 space-y-4 shadow-2xl">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-amber-300" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-white">გასაუბრება ჯერ მიმდინარეობს</h4>
                  <p className="text-xs text-white/70 mt-1 leading-relaxed">
                    გსურს დაასრულო ინტერვიუ და მიიღო შეფასება, თუ გააგრძელო საუბარი?
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmCloseOpen(false)}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition cursor-pointer"
                >
                  გაგრძელება
                </button>
                <button
                  type="button"
                  onClick={handleFinishAndScore}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition cursor-pointer"
                >
                  დასრულება და შეფასება
                </button>
                <button
                  type="button"
                  onClick={handleForceClose}
                  className="px-3.5 py-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 border border-rose-400/30 text-rose-200 text-xs font-bold transition cursor-pointer"
                >
                  გამოსვლა
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
