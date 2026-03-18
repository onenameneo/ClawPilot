export function getSidebarItemClassName(collapsed: boolean, active = false) {
  return `group flex w-full items-center rounded-xl cursor-pointer transition-all duration-200 ${
    collapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2.5 text-[13px]'
  } ${
    active
      ? 'bg-red-600 text-white shadow-lg shadow-red-300/30 font-semibold'
      : 'text-slate-800/65 hover:text-slate-800 hover:bg-white/55'
  }`
}
