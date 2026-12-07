import React from 'react';
import { ShieldAlert } from 'lucide-react';

/**
 * Distinct 403 Forbidden permission state — visually separated from empty-list states.
 */
export const ForbiddenState = ({
  title = 'ليس لديك صلاحية لعرض هذه الصفحة',
  description = 'هذا القسم مقيد بصلاحيات إدارية محددة. يرجى مراجعة مسؤول النظام لمنح الصلاحية المطلوبة.',
}) => {
  return (
    <div
      dir="rtl"
      className="flex flex-col items-center justify-center py-16 px-6 rounded-3xl bg-[#121215] border border-rose-500/30 text-center shadow-xl"
    >
      <div className="w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-400 flex items-center justify-center mb-4">
        <ShieldAlert className="w-8 h-8" />
      </div>
      <h3 className="text-base sm:text-lg font-black text-white mb-1.5">{title}</h3>
      <p className="text-xs sm:text-sm text-zinc-400 max-w-md leading-relaxed">{description}</p>
    </div>
  );
};

export default ForbiddenState;
