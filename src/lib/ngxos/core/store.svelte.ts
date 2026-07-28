// Svelte 5 runes state, importable from plain TS via the `.svelte.ts`
// extension.
//
// Adapted from nourgaser2.0: the `poweredOn`/`theme` pair is gone (no power
// cycle or theme catalog here) and replaced by `active`.
export const ngx = $state({
  // True once the terminal has been opened at least once this page load.
  //
  // ngxos gated its vim-style keys behind a "powered on" state; without an
  // equivalent, `/`, `j` and `k` would be hijacked for every visitor who
  // never wanted a terminal. Opening it once — by Ctrl+` or the footer
  // caret — is the opt-in. Deliberately not persisted: the site always
  // boots as the plain professional page.
  active: false,
  mode: 'normal' as 'normal' | 'terminal',
  // `x`/`y`/`width`/`height` are `null` until the user drags/resizes the
  // window — `null` means "use the default top-right CSS placement/size".
  terminal: {
    open: false,
    // A command to run once the terminal window has mounted and the shell has
    // loaded its scrollback. Needed because opening the terminal and having a
    // usable shell are not the same instant — the window is a lazy chunk — so
    // a caller like the `?` keybind cannot just call `submitLine` itself
    // without racing the scrollback restore.
    pendingCommand: null as string | null,
    x: null as number | null,
    y: null as number | null,
    width: null as number | null,
    height: null as number | null,
  },
  focusedSectionId: null as string | null,
  reducedMotion: false,
});
