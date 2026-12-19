import { useState } from 'react';

export function useQuizBuilder({ setSections }) {
  // Knowledge Check Quiz Builder Handlers per Lesson
  const [expandedQuizKey, setExpandedQuizKey] = useState(null);

  const handleToggleQuiz = (sIdx, lIdx) => {
    const itemKey = `${sIdx}-${lIdx}`;
    setSections((prev) =>
      prev.map((sec, sI) => {
        if (sI !== sIdx) return sec;
        return {
          ...sec,
          lessons: sec.lessons.map((les, lI) => {
            if (lI !== lIdx) return les;
            if (les.quiz) {
              if (window.confirm('დარწმუნებული ხართ, რომ გსურთ ამ ლექციიდან ტესტის წაშლა?')) {
                if (expandedQuizKey === itemKey) setExpandedQuizKey(null);
                return { ...les, quiz: null };
              }
              return les;
            } else {
              setExpandedQuizKey(itemKey);
              return {
                ...les,
                quiz: {
                  title: `ცოდნის შემოწმება: ${les.title || 'ლექციის ტესტი'}`,
                  description: 'უპასუხეთ კითხვებს ლექციის მასალის შესამოწმებლად.',
                  passingScorePercentage: 70,
                  questions: [
                    {
                      id: `q-${Date.now()}`,
                      questionText: 'რა არის ამ ლექციის მთავარი არქიტექტურული დასკვნა?',
                      explanation: 'გადახედეთ ვიდეო ლექციას ძირითადი პრინციპების დასაზუსტებლად.',
                      options: [
                        { id: `opt-${Date.now()}-1`, optionText: 'პირველი ძირითადი პრინციპი', isCorrect: true },
                        { id: `opt-${Date.now()}-2`, optionText: 'ალტერნატიული ვარიანტი', isCorrect: false }
                      ]
                    }
                  ]
                }
              };
            }
          })
        };
      })
    );
  };

  const handleAddQuizQuestion = (sIdx, lIdx) => {
    setSections((prev) =>
      prev.map((sec, sI) => {
        if (sI !== sIdx) return sec;
        return {
          ...sec,
          lessons: sec.lessons.map((les, lI) => {
            if (lI !== lIdx || !les.quiz) return les;
            const qNum = (les.quiz.questions?.length || 0) + 1;
            return {
              ...les,
              quiz: {
                ...les.quiz,
                questions: [
                  ...(les.quiz.questions || []),
                  {
                    id: `q-${Date.now()}`,
                    questionText: `კითხვა ${qNum}`,
                    explanation: '',
                    options: [
                      { id: `opt-${Date.now()}-1`, optionText: 'ვარიანტი A (სწორი)', isCorrect: true },
                      { id: `opt-${Date.now()}-2`, optionText: 'ვარიანტი B', isCorrect: false }
                    ]
                  }
                ]
              }
            };
          })
        };
      })
    );
  };

  const handleRemoveQuizQuestion = (sIdx, lIdx, qIdx) => {
    setSections((prev) =>
      prev.map((sec, sI) => {
        if (sI !== sIdx) return sec;
        return {
          ...sec,
          lessons: sec.lessons.map((les, lI) => {
            if (lI !== lIdx || !les.quiz || !les.quiz.questions) return les;
            if (les.quiz.questions.length <= 1) {
              alert('ტესტი უნდა შეიცავდეს მინიმუმ ერთ კითხვას.');
              return les;
            }
            return {
              ...les,
              quiz: {
                ...les.quiz,
                questions: les.quiz.questions.filter((_, idx) => idx !== qIdx)
              }
            };
          })
        };
      })
    );
  };

  const handleQuizQuestionChange = (sIdx, lIdx, qIdx, field, val) => {
    setSections((prev) =>
      prev.map((sec, sI) => {
        if (sI !== sIdx) return sec;
        return {
          ...sec,
          lessons: sec.lessons.map((les, lI) => {
            if (lI !== lIdx || !les.quiz?.questions?.[qIdx]) return les;
            return {
              ...les,
              quiz: {
                ...les.quiz,
                questions: les.quiz.questions.map((q, idx) =>
                  idx === qIdx ? { ...q, [field]: val } : q
                )
              }
            };
          })
        };
      })
    );
  };

  const handleAddQuizOption = (sIdx, lIdx, qIdx) => {
    setSections((prev) =>
      prev.map((sec, sI) => {
        if (sI !== sIdx) return sec;
        return {
          ...sec,
          lessons: sec.lessons.map((les, lI) => {
            if (lI !== lIdx || !les.quiz?.questions?.[qIdx]) return les;
            const question = les.quiz.questions[qIdx];
            const newOpt = {
              id: `opt-${Date.now()}-${(question.options?.length || 0) + 1}`,
              optionText: `ვარიანტი ${(question.options?.length || 0) + 1}`,
              isCorrect: false
            };
            return {
              ...les,
              quiz: {
                ...les.quiz,
                questions: les.quiz.questions.map((q, idx) =>
                  idx === qIdx ? { ...q, options: [...(q.options || []), newOpt] } : q
                )
              }
            };
          })
        };
      })
    );
  };

  const handleRemoveQuizOption = (sIdx, lIdx, qIdx, oIdx) => {
    setSections((prev) =>
      prev.map((sec, sI) => {
        if (sI !== sIdx) return sec;
        return {
          ...sec,
          lessons: sec.lessons.map((les, lI) => {
            if (lI !== lIdx || !les.quiz?.questions?.[qIdx]?.options) return les;
            const question = les.quiz.questions[qIdx];
            if (question.options.length <= 2) {
              alert('კითხვას უნდა ჰქონდეს მინიმუმ 2 სავარაუდო პასუხი.');
              return les;
            }
            const wasCorrect = question.options[oIdx].isCorrect;
            let newOpts = question.options.filter((_, idx) => idx !== oIdx);
            if (wasCorrect && newOpts.length > 0) {
              newOpts[0] = { ...newOpts[0], isCorrect: true };
            }
            return {
              ...les,
              quiz: {
                ...les.quiz,
                questions: les.quiz.questions.map((q, idx) =>
                  idx === qIdx ? { ...q, options: newOpts } : q
                )
              }
            };
          })
        };
      })
    );
  };

  const handleQuizOptionChange = (sIdx, lIdx, qIdx, oIdx, text) => {
    setSections((prev) =>
      prev.map((sec, sI) => {
        if (sI !== sIdx) return sec;
        return {
          ...sec,
          lessons: sec.lessons.map((les, lI) => {
            if (lI !== lIdx || !les.quiz?.questions?.[qIdx]?.options?.[oIdx]) return les;
            return {
              ...les,
              quiz: {
                ...les.quiz,
                questions: les.quiz.questions.map((q, idx) => {
                  if (idx !== qIdx) return q;
                  return {
                    ...q,
                    options: q.options.map((opt, optI) =>
                      optI === oIdx ? { ...opt, optionText: text } : opt
                    )
                  };
                })
              }
            };
          })
        };
      })
    );
  };

  const handleSetCorrectOption = (sIdx, lIdx, qIdx, oIdx) => {
    setSections((prev) =>
      prev.map((sec, sI) => {
        if (sI !== sIdx) return sec;
        return {
          ...sec,
          lessons: sec.lessons.map((les, lI) => {
            if (lI !== lIdx || !les.quiz?.questions?.[qIdx]?.options) return les;
            return {
              ...les,
              quiz: {
                ...les.quiz,
                questions: les.quiz.questions.map((q, idx) => {
                  if (idx !== qIdx) return q;
                  return {
                    ...q,
                    options: q.options.map((opt, optI) => ({
                      ...opt,
                      isCorrect: optI === oIdx
                    }))
                  };
                })
              }
            };
          })
        };
      })
    );
  };

  return {
    expandedQuizKey,
    setExpandedQuizKey,
    handleToggleQuiz,
    handleAddQuizQuestion,
    handleRemoveQuizQuestion,
    handleQuizQuestionChange,
    handleAddQuizOption,
    handleRemoveQuizOption,
    handleQuizOptionChange,
    handleSetCorrectOption
  };
}
