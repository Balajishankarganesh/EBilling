import React, { forwardRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface UnitPickerProps {
  value: string; // e.g. "1 Pkt"
  options: string[];
  onChange: (value: string) => void;
  /** Enter on the open list, after the unit is chosen: move on */
  onConfirm: () => void;
}

const name = (unit: string) => unit.replace(/^1\s+/, '');

/**
 * A dropdown that opens as soon as it is reached with the keyboard, which a native
 * <select> cannot do reliably.
 */
export const UnitPicker = forwardRef<HTMLButtonElement, UnitPickerProps>(
  ({ value, options, onChange, onConfirm }, ref) => {
    const [open, setOpen] = useState(false);
    const [highlight, setHighlight] = useState(0);

    const show = () => {
      setHighlight(Math.max(0, options.indexOf(value)));
      setOpen(true);
    };

    const onKeyDown = (e: React.KeyboardEvent) => {
      if (!open) {
        if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
          e.preventDefault();
          show();
        }
        return;
      }
      const letter = e.key.length === 1
        ? options.findIndex(o => name(o).toLowerCase().startsWith(e.key.toLowerCase()))
        : -1;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const step = e.key === 'ArrowDown' ? 1 : -1;
        setHighlight(h => (h + step + options.length) % options.length);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        setOpen(false);
        onChange(options[highlight]);
        onConfirm();
      } else if (e.key === 'Escape') {
        // Closes the list only; Escape must not also reset the bill
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
      } else if (letter >= 0) {
        e.preventDefault();
        setHighlight(letter);
      }
    };

    return (
      <div className="relative">
        <button
          ref={ref}
          type="button"
          aria-label="New item unit"
          aria-haspopup="listbox"
          aria-expanded={open}
          onFocus={show}
          onClick={show}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          className="w-full sm:w-24 h-[38px] px-3 flex items-center justify-between text-sm border border-gray-300 rounded-lg bg-white focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
        >
          {name(value)}
          <ChevronDown className="w-4 h-4 text-gray-500" />
        </button>
        {open && (
          <ul role="listbox" className="absolute z-30 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg py-1 text-sm">
            {options.map((option, i) => (
              <li
                key={option}
                role="option"
                aria-selected={i === highlight}
                // Keeps focus on the button while the mouse is used
                onMouseDown={e => e.preventDefault()}
                onMouseEnter={() => setHighlight(i)}
                onClick={() => {
                  onChange(option);
                  setOpen(false);
                }}
                className={`px-3 py-1.5 cursor-pointer ${i === highlight ? 'bg-orange-600 text-white' : 'text-gray-800'}`}
              >
                {name(option)}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }
);
UnitPicker.displayName = 'UnitPicker';
