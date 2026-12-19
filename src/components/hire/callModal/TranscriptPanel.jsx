import React, { useEffect, useRef } from 'react';

export default function TranscriptPanel({ transcript, interimText }) {
  const transcriptBottomRef = useRef(null);

  useEffect(() => {
    transcriptBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, interimText]);

  return (
    <div className="h-44 overflow-y-auto rounded-2xl bg-black/30 border border-white/10 p-4 space-y-2.5 text-sm">
      {transcript.length === 0 && !interimText ? (
        <div className="h-full flex items-center justify-center text-white/40 text-xs">
          საუბრის ტრანსკრიპტი აქ გამოჩნდება ლაივში...
        </div>
      ) : (
        <>
          {transcript.map((turn, idx) => (
            <div
              key={idx}
              className={`flex ${
                turn.speaker === 'candidate' ? 'justify-end' : 'justify-start'
              }`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2 leading-relaxed ${
                  turn.speaker === 'candidate'
                    ? 'bg-violet-600/35 border border-violet-400/30 text-white'
                    : 'bg-white/[0.07] border border-white/10 text-white/90'
                }`}
              >
                <div className="text-[10px] font-bold uppercase tracking-wider opacity-60 mb-0.5">
                  {turn.speaker === 'candidate' ? 'შენ' : 'UnarHire AI'}
                </div>
                {turn.text}
              </div>
            </div>
          ))}
          {interimText && (
            <div className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl px-3.5 py-2 leading-relaxed bg-violet-600/20 border border-dashed border-violet-400/40 text-white/80 italic">
                <div className="text-[10px] font-bold uppercase tracking-wider opacity-60 mb-0.5">
                  შენ (საუბრობ...)
                </div>
                {interimText}
              </div>
            </div>
          )}
        </>
      )}
      <div ref={transcriptBottomRef} />
    </div>
  );
}
