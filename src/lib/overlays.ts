// Several dialogs, popovers and menus keep their open state to themselves, so these look for them on
// the page.

/** Whether a modal dialog is open. One that is closing, a popover or a menu doesn't count. */
export function isDialogOpen(): boolean {
  return (
    document.querySelector(
      '[data-slot="dialog-content"][data-state="open"], [data-slot="alert-dialog-content"][data-state="open"]',
    ) !== null
  )
}

/** Whether any dialog, popover or menu is on the page, including while it closes. */
export function isOverlayPresent(): boolean {
  return document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]') !== null
}
