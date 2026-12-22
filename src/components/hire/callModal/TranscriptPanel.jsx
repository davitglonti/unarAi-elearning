import React, { useEffect, useRef } from 'react';

export default function TranscriptPanel({ transcript, interimText, streamingAiText }) {
  const transcriptBottomRef = useRef(null);

  useEffect(() => {
    transcriptBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript, interimText, streamingAiText]);

  return (
    <div className="h-[260px] lg:h-[385px] overflow-y-auto rounded-2xl bg-black/35 border border-white/10 p-4 space-y-2.5 text-sm flex-1">
      {transcript.length === 0 && !interimText && !streamingAiText ? (
        <div className="h-full flex items-center justify-center text-white/40 text-xs text-center px-4">
          საუბრის ტრანსკრიპტი აქ გამოჩნდება ლაივში — პასუხის დასრულებისთანავე აუდიოთი ზუსტდება...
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
                className={`max-w-[88%] rounded-2xl px-3.5 py-2 leading-relaxed ${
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
          {streamingAiText && (
            <div className="flex justify-start">
              <div className="max-w-[88%] rounded-2xl px-3.5 py-2 leading-relaxed bg-violet-500/15 border border-violet-400/30 text-white/90">
                <div className="text-[10px] font-bold uppercase tracking-wider opacity-60 mb-0.5">
                  UnarHire AI (საუბრობს...)
                </div>
                {streamingAiText}
              </div>
            </div>
          )}
          {interimText && (
            <div className="flex justify-end">
              <div className="max-w-[88%] rounded-2xl px-3.5 py-2 leading-relaxed bg-violet-600/20 border border-dashed border-violet-400/40 text-white/80 italic">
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
