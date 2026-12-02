import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { Dialog } from './Dialog';
import { api } from '../services/api';
import type { Post } from '../types';

interface CreatePinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPinCreated: (pin: Post) => void;
}

export function CreatePinModal({ isOpen, onClose, onPinCreated }: CreatePinModalProps) {
  const [selection, setSelection] = useState<{ file: File; url: string } | null>(null);
  const [caption, setCaption] = useState('');
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (selection) return () => URL.revokeObjectURL(selection.url);
  }, [selection]);

  if (!isOpen) return null;

  function chooseFile(file?: File) {
    if (!file || progress) return;
    if (!file.type.startsWith('image/')) {
      setError('Choose an image file.');
      return;
    }
    setSelection({ file, url: URL.createObjectURL(file) });
    setError('');
  }

  function dismiss() {
    if (!progress) onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selection || !caption.trim()) {
      setError('Choose an image and add a caption.');
      return;
    }
    setError('');
    try {
      setProgress('Preparing upload…');
      const { uploadUrl, publicUrl } = await api.getPresignedUrl(selection.file.name, selection.file.type);
      setProgress('Uploading image…');
      let uploadedPost: Post | undefined;
      try {
        await api.uploadBinaryToR2(uploadUrl, selection.file);
      } catch (failure) {
        if (selection.file.size > 10 * 1024 * 1024) throw failure;
        setProgress('Uploading through Atelier…');
        uploadedPost = await api.publishViaServer(selection.file, caption.trim());
      }
      setProgress('Publishing image…');
      onPinCreated(uploadedPost ?? await api.createPost(publicUrl, caption.trim()));
      setSelection(null);
      setCaption('');
      onClose();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not publish the image.');
    } finally {
      setProgress('');
    }
  }

  return (
    <Dialog titleId="upload-title" className="form-dialog upload-dialog" onClose={dismiss}>
      <div className="dialog-panel">
        <div className="dialog-heading">
          <h2 id="upload-title">Upload an image.</h2>
          <button type="button" className="icon-button" aria-label="Close upload dialog" onClick={dismiss} disabled={!!progress}><X size={20} /></button>
        </div>
        <form className="peach-form upload-layout" onSubmit={submit}>
          <input ref={input} hidden type="file" accept="image/*" onChange={(event) => { chooseFile(event.target.files?.[0]); event.target.value = ''; }} />
          <button
            type="button"
            className="upload-zone"
            disabled={!!progress}
            onClick={() => input.current?.click()}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => { event.preventDefault(); chooseFile(event.dataTransfer.files[0]); }}
          >
            {selection ? <img src={selection.url} alt="Upload preview" /> : <ImagePlus size={28} aria-hidden="true" />}
            <strong>{selection ? 'Replace image' : 'Choose an image'}</strong>
            {!selection && <span>Or drop it here</span>}
          </button>
          <div className="upload-fields">
          <label>Caption<textarea value={caption} rows={4} onChange={(event) => setCaption(event.target.value)} required disabled={!!progress} /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
          {progress && <p className="form-progress" role="status">{progress}</p>}
          <button className="button button-dark" type="submit" disabled={!!progress}>{progress ? 'Publishing…' : 'Publish image'}</button>
          </div>
        </form>
      </div>
    </Dialog>
  );
}
