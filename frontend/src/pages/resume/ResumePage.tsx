import { DragEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Upload, Trash2 } from 'lucide-react';
import { getErrorMessage } from '../../api/client';
import { resumesApi } from '../../api/resumes';
import { SkillChips } from '../../components/applications/SkillChips';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/ui/StateMessages';
import type { Resume } from '../../types/resume';
import { formatDate } from '../../utils/format';
import { formatFileSize, MAX_RESUME_BYTES } from '../../utils/score';

export function ResumePage() {
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Resume | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = () => {
    setIsLoading(true);
    setLoadError(null);
    resumesApi
      .list()
      .then(setResumes)
      .catch((err) => setLoadError(getErrorMessage(err, 'Could not load your resumes.')))
      .finally(() => setIsLoading(false));
  };

  useEffect(load, []);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    const extension = file.name.toLowerCase().split('.').pop();
    if (extension !== 'pdf' && extension !== 'docx') {
      setUploadError('Upload a PDF or DOCX file.');
      return;
    }
    if (file.size > MAX_RESUME_BYTES) {
      setUploadError('Resume must be smaller than 5 MB.');
      return;
    }
    setIsUploading(true);
    try {
      const created = await resumesApi.upload(file);
      setResumes((current) => [created, ...current]);
    } catch (err) {
      setUploadError(getErrorMessage(err, 'Upload failed. Please try again.'));
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    void handleFile(event.dataTransfer.files[0]);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      await resumesApi.remove(pendingDelete.id);
      setResumes((current) => current.filter((item) => item.id !== pendingDelete.id));
      setPendingDelete(null);
    } catch (err) {
      setUploadError(getErrorMessage(err, 'Could not delete this resume.'));
      setPendingDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-ink">Resume</h1>
        <p className="text-sm text-ink-muted">Upload your resume once. JobPilot reads your skills and sections to power matching.</p>
      </header>

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`flex cursor-pointer flex-col items-center gap-3 rounded-card border-2 border-dashed bg-white p-8 text-center transition ${isDragging ? 'border-brand-500 bg-brand-50' : 'border-slate-300 hover:border-brand-500'}`}
      >
        <Upload className="h-8 w-8 text-brand-600" aria-hidden="true" />
        <span className="text-sm font-semibold text-ink">{isUploading ? 'Uploading and reading your resume…' : 'Drop a PDF or DOCX here, or click to choose'}</span>
        <span className="text-xs text-ink-muted">Up to 5 MB. Text-based files only; scanned images are not supported yet.</span>
        <input
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="sr-only"
          disabled={isUploading}
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = '';
          }}
          aria-label="Upload resume"
        />
      </label>

      {uploadError && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{uploadError}</p>}
      {isLoading && <LoadingState message="Loading your resumes..." />}
      {loadError && <ErrorState message={loadError} onRetry={load} />}

      {!isLoading && !loadError && resumes.length === 0 && (
        <EmptyState title="No resume yet" description="Upload your resume to see the skills JobPilot found and to start matching." />
      )}

      <ul className="space-y-4">
        {resumes.map((resume) => (
          <li key={resume.id} className="rounded-card bg-white p-6 shadow-card">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="font-semibold text-ink">{resume.file_name}</p>
                  <p className="text-xs text-ink-muted">
                    Version {resume.version} · {formatFileSize(resume.file_size)} · Uploaded {formatDate(resume.created_at)}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Link to="/ai-analyzer">
                  <Button variant="secondary" className="h-9 px-3 text-xs">Analyze match</Button>
                </Link>
                <Button variant="ghost" className="h-9 px-3 text-xs text-red-600" onClick={() => setPendingDelete(resume)} aria-label={`Delete ${resume.file_name}`}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </div>

            <div className="mt-4 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Skills found ({resume.skills.length})</h2>
              {resume.skills.length ? <SkillChips skills={resume.skills} /> : <p className="text-sm text-ink-muted">No catalogued skills detected. You can still match against job keywords.</p>}
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-3 text-xs text-ink-muted">
              <p><span className="font-semibold text-ink">Experience:</span> {resume.experience ? 'Detected' : 'Not detected'}</p>
              <p><span className="font-semibold text-ink">Projects:</span> {resume.projects ? 'Detected' : 'Not detected'}</p>
              <p><span className="font-semibold text-ink">Education:</span> {resume.education ? 'Detected' : 'Not detected'}</p>
            </div>
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this resume?"
        message="The file and its parsed skills are removed. Past match results stay in your history."
        confirmLabel="Delete resume"
        isWorking={isDeleting}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
