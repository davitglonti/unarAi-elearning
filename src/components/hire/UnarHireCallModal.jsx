import React from 'react';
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
  const micTest = useMicTest();
  const call = useUnarHireCall({
    course,
    isOpen,
    onCompleted,
    stopMicTest: micTest.stopMicTest,
  });

  if (!isOpen || !course) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0B0719]/80 backdrop-blur-md p-4">
      <div className="relative w-full max-w-2xl rounded-3xl bg-[#120D24] text-white border border-white/10 shadow-2xl overflow-hidden">
        {/* Header */}
        <CallModalHeader
          courseTitle={course.title}
          phase={call.phase}
          elapsedSeconds={call.elapsedSeconds}
          onClose={() => {
            call.cleanupMediaAndSocket();
            onClose?.();
          }}
        />

        {/* Body */}
        <div className="p-6">
          {call.phase === 'precall' && (
            <PrecallView
              language={call.language}
              onSelectLanguage={call.setLanguage}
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
              onInterruptAi={call.handleInterruptAi}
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
              onClose={onClose}
            />
          )}
        </div>
      </div>
    </div>
  );
}
