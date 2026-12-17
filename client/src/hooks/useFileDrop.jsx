import { useRef, useState } from 'react';
import { IMAGE_TYPES } from '../utils/files';

/** Hidden file input + drag and drop. Returns props for the drop area and a function that opens the file picker. onFiles gets an array. */
export function useFileDrop(onFiles, { accept = IMAGE_TYPES, multiple = false, label = 'Choose a photo' } = {}) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const give = (list) => { const files = [...list]; if (files.length) onFiles(multiple ? files : files.slice(0, 1)); };
  return {
    over,
    browse: () => input.current.click(),
    area: {
      onDragOver: (e) => { e.preventDefault(); setOver(true); },
      onDragLeave: (e) => !e.currentTarget.contains(e.relatedTarget) && setOver(false),
      onDrop: (e) => { e.preventDefault(); setOver(false); give(e.dataTransfer.files); },
    },
    field: <input ref={input} type="file" multiple={multiple} accept={accept.join(',')} className="hidden" data-testid="file" aria-label={label} onChange={(e) => { give(e.target.files); e.target.value = ''; }} />,
  };
}
