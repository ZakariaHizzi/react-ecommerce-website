// Shared Tailwind utility class tokens for the admin panel.
// Keep full class strings here so Tailwind can detect them during build.

export const ui = {
  card: "rounded-[18px] border border-line bg-white shadow-[0_10px_30px_rgba(0,0,0,0.04)]",
  cardSoft:
    "rounded-2xl border border-line bg-white shadow-[0_8px_24px_rgba(0,0,0,0.03)]",

  btn: "inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border border-transparent font-sans text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
  btnPrimary:
    "bg-brand text-white enabled:hover:-translate-y-px enabled:hover:bg-[#e9760f]",
  btnGhost:
    "border-line bg-white text-heading enabled:hover:border-brand enabled:hover:text-brand",
  btnSm: "px-3.5 py-[7px] text-[13px]",
  btnMd: "px-[18px] py-2.5",

  statGrid: "mb-[22px] grid gap-4",
  statCard:
    "flex items-center gap-3.5 rounded-2xl border border-line bg-white px-5 py-[18px] shadow-[0_8px_24px_rgba(0,0,0,0.03)]",
  statIcon:
    "flex size-[46px] shrink-0 items-center justify-center rounded-xl text-[19px]",
  statIconBrand: "bg-brand/15 text-brand",
  statIconRed: "bg-[#e74c3c]/10 text-[#e74c3c]",
  statIconGreen: "bg-[#00c853]/10 text-[#00a344]",
  statIconAmber: "bg-[#f1c40f]/20 text-[#c79a00]",
  statLabel:
    "mb-0.5 block text-xs uppercase tracking-[0.4px] text-muted",
  statValue: "block font-display text-2xl leading-none text-heading",

  toolbar:
    "mb-4 flex flex-wrap items-center justify-between gap-3.5 max-[750px]:items-stretch",
  search:
    "relative min-w-[240px] max-w-[420px] flex-1 max-[750px]:min-w-0 max-[750px]:max-w-none",
  searchIcon:
    "pointer-events-none absolute left-[15px] top-1/2 -translate-y-1/2 text-[14px] text-[#aaa]",
  searchInput:
    "w-full rounded-full border border-line bg-white py-[11px] pl-10 pr-4 font-sans text-sm text-heading transition placeholder:text-[#aaa] focus:border-brand focus:shadow-[0_0_0_3px_rgba(255,135,22,0.15)] focus:outline-none",
  toolbarRight: "flex flex-wrap items-center gap-2.5 max-[750px]:w-full",
  filters: "flex flex-wrap gap-2",

  filterBtn:
    "cursor-pointer rounded-full border px-[15px] py-2 font-sans text-[13px] font-medium transition",
  filterBtnActive: "border-brand bg-brand text-white",
  filterBtnIdle:
    "border-line bg-white text-heading hover:border-brand hover:text-brand",

  select:
    "max-w-[220px] cursor-pointer rounded-full border border-line bg-white px-3.5 py-[9px] font-sans text-[13px] font-medium text-heading focus:border-brand focus:shadow-[0_0_0_3px_rgba(255,135,22,0.15)] focus:outline-none max-[750px]:max-w-none max-[750px]:flex-1",

  errorBar:
    "flex flex-wrap items-center justify-between gap-3 border-b border-[#e74c3c]/15 bg-[#e74c3c]/10 px-4.5 py-3.5",
  errorText: "m-0 text-sm text-[#e74c3c]",

  stateBox:
    "flex flex-col items-center justify-center gap-3 px-5 py-[60px] text-center",
  stateIcon: "text-[34px] text-[#d6d6d6]",
  stateTitle: "mt-0.5 text-[19px] text-heading",
  stateText: "m-0 text-sm text-muted",

  spinner:
    "inline-block size-[22px] shrink-0 animate-spin rounded-full border-[3px] border-brand/20 border-t-brand",
  spinnerSm: "size-3.5 border-2",

  tableWrap: "w-full overflow-x-auto",
  table: "w-full border-collapse max-[750px]:min-w-0",
  tr: "transition-colors hover:bg-[#fffaf5] [&:last-child>td]:border-b-0 max-[750px]:block max-[750px]:w-full max-[750px]:border-b max-[750px]:border-[#f1f1f1] max-[750px]:px-4 max-[750px]:py-3.5 max-[750px]:last:border-b-0",
  th: "border-b border-[#eee] bg-[#fafafa] px-5 py-[15px] text-left text-[11px] font-bold uppercase tracking-[0.7px] text-[#8a8f98]",
  td: "border-b border-[#f1f1f1] px-5 py-[15px] align-middle text-sm max-[750px]:border-0 max-[750px]:px-0 max-[750px]:py-1.5",
  tdRow:
    "border-b border-[#f1f1f1] px-5 py-[15px] align-middle text-sm max-[750px]:flex max-[750px]:items-center max-[750px]:justify-between max-[750px]:gap-3 max-[750px]:border-0 max-[750px]:px-0 max-[750px]:py-1.5 max-[750px]:before:shrink-0 max-[750px]:before:text-[11px] max-[750px]:before:font-bold max-[750px]:before:uppercase max-[750px]:before:tracking-[0.5px] max-[750px]:before:text-[#9a9a9a] max-[750px]:before:content-[attr(data-label)]",

  hint: "mt-4 text-center text-[12.5px] text-muted",
  hintCode:
    "rounded-md border border-line bg-white px-1.5 py-px text-xs text-heading",

  pill: "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold",
  pillAdmin: "bg-brand/15 text-[#d96c00]",
  pillUser: "bg-[#00c853]/10 text-[#008a3a]",

  actionBtn:
    "inline-flex cursor-pointer items-center justify-center gap-[7px] whitespace-nowrap rounded-full border px-3.5 py-2 font-sans text-[12.5px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60",
  actionPromote:
    "border-brand/25 bg-brand/10 text-[#d96c00] enabled:hover:border-brand enabled:hover:bg-brand enabled:hover:text-white",
  actionDanger:
    "border-[#e74c3c]/20 bg-[#e74c3c]/10 text-[#d63a2a] enabled:hover:border-[#e74c3c] enabled:hover:bg-[#e74c3c] enabled:hover:text-white",
};
