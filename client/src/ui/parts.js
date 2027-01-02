import { el } from './dom.js';
import { icon } from './icons.js';

export const DIFFICULTY = ['', 'Easy', 'Normal', 'Tricky', 'Hard', 'Very hard'];

export function stars(count, size = 20, total = 3) {
  return el('span.stars', { role: 'img', 'aria-label': `${count} of ${total} stars` }, Array.from({ length: total }, (_, i) => {
    const star = icon('star', size);
    if (i < count) star.classList.add('is-on');
    return star;
  }));
}

export function button(label, onclick, { kind = '', iconName = null, ...attributes } = {}) {
  return el(`button.button${kind ? `.${kind.split(' ').join('.')}` : ''}`, { type: 'button', onclick, ...attributes }, [iconName && icon(iconName, 20), label]);
}

export function iconButton(name, label, onclick) {
  return el('button.icon-button', { type: 'button', 'aria-label': label, title: label, onclick }, [icon(name, 22)]);
}

/** A window that looks like a manila folder. */
export function folder(title, { onclose = null, closeIcon = 'close', width = null }, content) {
  return el('div.screen', {}, [
    el('div.shade', {}, [
      el('section.folder', { role: 'dialog', 'aria-label': title, style: width ? { '--wide': width } : {} }, [
        el('header.folder-tab', {}, [
          onclose && closeIcon === 'back' ? iconButton('back', 'Back', onclose) : null,
          el('h2', {}, [title]),
          onclose && closeIcon !== 'back' ? iconButton('close', 'Close', onclose) : null,
        ]),
        el('div.folder-body', {}, content),
      ]),
    ]),
  ]);
}

export function slider(label, value, { min = 0, max = 1, step = 0.05 }, onchange) {
  const filled = (at) => `${((at - min) / (max - min)) * 100}%`;
  return el('label.field', {}, [el('span', {}, [label]), el('input', {
    type: 'range', min, max, step, value, style: { '--filled': filled(value) },
    oninput: ({ target }) => { target.style.setProperty('--filled', filled(Number(target.value))); onchange(Number(target.value)); },
  })]);
}

export function toggle(label, value, onchange) {
  return el('label.switch', {}, [label, el('input', { type: 'checkbox', checked: value, onchange: (event) => onchange(event.target.checked) })]);
}

export function select(label, value, options, onchange) {
  return el('label.field', {}, [el('span', {}, [label]), el('select', { onchange: (event) => onchange(event.target.value) }, options.map(([id, text]) => el('option', { value: id, selected: id === value }, [text])))]);
}

/** Tab bar. `onselect` gets the id of the chosen tab. */
export function tabs(entries, selected, onselect) {
  return el('div.tabs', { role: 'tablist' }, entries.map(([id, label]) => el('button', { type: 'button', role: 'tab', 'aria-selected': String(id === selected), onclick: () => onselect(id) }, [label])));
}
