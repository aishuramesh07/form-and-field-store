import { useEffect, useId, useMemo, useState } from "react";

export default function SearchableSelect({
  id,
  label,
  value,
  options,
  onChange,
  placeholder,
  disabled = false,
  allowCustom = false,
  required = false,
}) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const listId = `${inputId}-options`;
  const selectedOption = options.find((option) => option.value === value);
  const selectedLabel = selectedOption?.label ?? (allowCustom ? value : "");
  const [query, setQuery] = useState(selectedLabel);
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    if (!editing) setQuery(selectedLabel);
  }, [selectedLabel, editing]);

  const visibleOptions = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    const matches = options.filter((option) => option.label.toLocaleLowerCase().includes(search));
    const exactMatch = options.some((option) => option.label.toLocaleLowerCase() === search);
    if (allowCustom && search && !exactMatch) {
      matches.push({ value: query.trim(), label: `Use "${query.trim()}"` });
    }
    return matches;
  }, [allowCustom, options, query]);

  function choose(option) {
    onChange(option.value);
    setQuery(option.label.startsWith('Use "') ? option.value : option.label);
    setEditing(false);
    setOpen(false);
    setActiveIndex(-1);
  }

  function handleKeyDown(event) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.min(index + 1, visibleOptions.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (activeIndex >= 0) choose(visibleOptions[activeIndex]);
    } else if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  }

  return (
    <div className="searchable-select">
      <label htmlFor={inputId}>{label}</label>
      <input
        id={inputId}
        type="search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && !disabled}
        aria-controls={listId}
        aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        aria-required={required}
        autoComplete="off"
        value={query}
        placeholder={placeholder}
        disabled={disabled}
        onFocus={() => {
          setEditing(true);
          setOpen(true);
          setQuery("");
          setActiveIndex(-1);
        }}
        onBlur={() => {
          setOpen(false);
          setEditing(false);
          setActiveIndex(-1);
        }}
        onKeyDown={handleKeyDown}
        onChange={(event) => {
          setEditing(true);
          setQuery(event.target.value);
          setOpen(true);
          setActiveIndex(-1);
          onChange("");
        }}
      />
      {open && !disabled && (
        <ul className="searchable-select-options" id={listId} role="listbox" aria-label={label}>
          {visibleOptions.length > 0 ? visibleOptions.map((option, index) => (
            <li
              id={`${listId}-${index}`}
              key={`${option.value}-${option.label}`}
              role="option"
              aria-selected={option.value === value}
              className={index === activeIndex ? "active" : ""}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => choose(option)}
            >
              {option.label}
            </li>
          )) : (
            <li className="no-options" role="presentation">No matching options</li>
          )}
        </ul>
      )}
    </div>
  );
}
