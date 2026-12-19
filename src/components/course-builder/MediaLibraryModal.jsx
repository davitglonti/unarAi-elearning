import React, { useEffect, useState, useCallback } from 'react';
import {
  X,
  Video,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Sparkles,
  RefreshCw,
  FolderOpen,
} from 'lucide-react';
import { api } from '../../services/api';

export function MediaLibraryModal({ isOpen, onClose, onSelectAsset }) {
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAssets = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.instructor.getMyMediaAssets(60);
      setAssets(Array.isArray(data) ? data : []);
    } catch {
      setAssets([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadAssets();
    }
  }, [isOpen, loadAssets]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-[28px] border border-[#E2E8F0] shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[82vh]">
        <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#FAFAFB] flex items-center justify-between gap-3">
          <div>
            <h3 className="font-poppins font-bold text-base sm:text-lg text-[#0B0719] flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-[#7C3AED]" />
              <span>ჩემი ატვირთული ვიდეოები</span>
            </h3>
            <p className="text-[11px] text-[#464555] mt-0.5">
              მიაბით უკვე ატვირთული ვიდეო 1 კლიკით — ხელახალი ატვირთვისა და AI ტოკენების დახარჯვის გარეშე.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadAssets}
              className="p-2 rounded-xl bg-white border border-[#E2E8F0] text-[#464555] hover:text-[#7C3AED] cursor-pointer"
              title="განახლება"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white border border-[#E2E8F0] text-[#464555] hover:text-[#0B0719] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-2.5">
          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#464555]">
              <Loader2 className="w-4 h-4 animate-spin text-[#7C3AED]" />
              <span>ვიდეოების ბიბლიოთეკა იტვირთება...</span>
            </div>
          ) : assets.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Video className="w-8 h-8 text-gray-300 mx-auto" />
              <p className="text-xs font-bold text-[#0B0719]">ატვირთული ვიდეოები ჯერ არ არის</p>
              <p className="text-[11px] text-[#464555]">
                ატვირთული ლექციები ავტომატურად შეინახება აქ, რათა გაწყვეტის შემთხვევაშიც არ დაიკარგოს.
              </p>
            </div>
          ) : (
            assets.map((asset) => {
              const quizCount = asset.analysis?.generatedQuiz?.questions?.length || 0;
              return (
                <div
                  key={asset.id}
                  className="p-4 rounded-2xl border border-[#E2E8F0] bg-[#FAFAFB] hover:bg-white hover:border-[#7C3AED]/50 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-xs sm:text-sm text-[#0B0719] truncate max-w-md">
                        {asset.suggestedTitle || asset.originalFileName}
                      </span>
                      {asset.analysisStatus === 'Ready' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[#006C49] text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>AI მზადაა</span>
                        </span>
                      ) : asset.analysisStatus === 'Failed' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                          <AlertCircle className="w-3 h-3" />
                          <span>ანალიზი ვერ შედგა</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-violet-50 text-[#6D28D9] text-[10px] font-bold">
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>AI ამუშავებს...</span>
                        </span>
                      )}
                      {quizCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 text-[10px] font-bold">
                          <Sparkles className="w-3 h-3" />
                          <span>{quizCount} კითხვა</span>
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#464555] truncate">
                      {asset.originalFileName}
                      {asset.durationMinutes > 0 ? ` · ${asset.durationMinutes} წთ` : ''} ·{' '}
                      {new Date(asset.createdAt).toLocaleString('ka-GE')}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onSelectAsset(asset);
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    მიმაგრება
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
export default MediaLibraryModal;
