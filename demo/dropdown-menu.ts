import { type Child, h } from '../src/view/element.ts'
import './dropdown-menu.css'

export type MenuItem = { href: string; isChosen: boolean; content: Child }

/** A button that shows the chosen link and opens a menu with all of them. */
export const dropdownMenu = (id: string, label: string, items: MenuItem[]): Child => [
  h(
    'button',
    { type: 'button', class: 'dropdown-button', popovertarget: id, 'aria-haspopup': 'menu' },
    h('span', { class: 'visually-hidden' }, `${label}: `),
    items.find(({ isChosen }) => isChosen)?.content,
  ),
  h(
    'div',
    {
      id,
      class: 'dropdown-menu',
      popover: 'auto',
      role: 'menu',
      'aria-label': label,
      ontoggle: focusChosen,
      onkeydown: onKeyDown,
      onclick: (event: MouseEvent) => (event.currentTarget as HTMLElement).hidePopover(),
    },
    items.map(({ href, isChosen, content }) =>
      h('a', { href, role: 'menuitemradio', 'aria-checked': isChosen, tabindex: -1 }, content),
    ),
  ),
]

function focusChosen({ currentTarget, newState }: ToggleEvent): void {
  if (newState !== 'open') return
  ;(currentTarget as HTMLElement).querySelector<HTMLElement>('[aria-checked=true]')?.focus()
}

function onKeyDown(event: KeyboardEvent): void {
  const menu = event.currentTarget as HTMLElement
  // Focus goes back to the button, from where Tab goes on.
  if (event.key === 'Tab') return menu.hidePopover()
  const items = [...menu.querySelectorAll('a')]
  const at = items.findIndex((item) => item === document.activeElement)
  const targets: Record<string, number> = {
    ArrowDown: (at + 1) % items.length,
    ArrowUp: at - 1,
    Home: 0,
    End: -1,
  }
  const target = targets[event.key]
  if (target === undefined && event.key !== ' ') return
  event.preventDefault()
  if (target === undefined) items[at]?.click()
  else items.at(target)?.focus()
}
