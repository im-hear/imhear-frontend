export function isInputTarget(target: EventTarget | null) {
  return (
    target instanceof Element &&
    Boolean(
      target.closest(
        'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="combobox"],[role="searchbox"],[role="slider"],[role="spinbutton"]',
      ),
    )
  )
}

export function usesNativeNavigation(target: EventTarget | null) {
  return (
    isInputTarget(target) ||
    (target instanceof Element &&
      Boolean(
        target.closest(
          'summary,svg,canvas,[role="radio"],[role="tab"],[role="listbox"],[role="menu"],[role="tree"],[role="grid"]',
        ),
      ))
  )
}
