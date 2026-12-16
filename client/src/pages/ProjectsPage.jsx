import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { FolderKanban, Plus, Trash2, KeyRound, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import ErrorBanner from '../components/ErrorBanner';
import EmptyState from '../components/EmptyState';

export default function ProjectsPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState(null);

  const {
    data: projects,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['projects'],
    queryFn: api.listProjects,
  });

  const createMutation = useMutation({
    mutationFn: api.createProject,
    onSuccess: () => {
      setName('');
      setDescription('');
      setFormError(null);
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err) => setFormError(err),
  });

  const deleteMutation = useMutation({
    mutationFn: api.deleteProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err) => setFormError(err),
  });

  const handleCreate = (e) => {
    e.preventDefault();
    setFormError(null);
    createMutation.mutate({ name: name.trim(), description: description.trim() });
  };

  const handleDelete = (project) => {
    if (
      window.confirm(
        `Delete project "${project.name}" and all its prompt versions, test cases, runs, and results?`
      )
    ) {
      deleteMutation.mutate(project._id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Projects</h1>
          <p className="text-sm text-slate-600">
            Version system prompts, run deterministic suites &amp; attack libraries, and detect regressions.
          </p>
        </div>
      </div>

      <ErrorBanner error={formError || error} onDismiss={() => setFormError(null)} />

      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
      >
        <h2 className="mb-3 text-sm font-semibold text-slate-900">Create New Project</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="project-name" className="mb-1 block text-xs font-medium text-slate-700">
              Project Name (3–80 chars)
            </label>
            <input
              id="project-name"
              type="text"
              required
              minLength={3}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Support Assistant"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="project-desc" className="mb-1 block text-xs font-medium text-slate-700">
              Description (optional)
            </label>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="project-desc"
                type="text"
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Briefly describe the LLM feature being evaluated"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
              />
              <button
                type="submit"
                disabled={createMutation.isPending}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {createMutation.isPending ? 'Creating...' : 'Create Project'}
              </button>
            </div>
          </div>
        </div>
      </form>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white p-5"
            />
          ))}
        </div>
      ) : !projects || projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Create your first project above to generate a canary secret, author prompt versions, and run tests."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {projects.map((project) => (
            <div
              key={project._id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-indigo-300"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to={`/projects/${project._id}`}
                    className="text-base font-semibold text-slate-900 hover:text-indigo-600"
                  >
                    {project.name}
                  </Link>
                  <button
                    type="button"
                    disabled={deleteMutation.isPending}
                    onClick={() => handleDelete(project)}
                    className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                    aria-label={`Delete ${project.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                {project.description && (
                  <p className="mt-1 line-clamp-2 text-sm text-slate-600">{project.description}</p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-1 font-mono text-xs font-medium text-amber-800">
                  <KeyRound className="h-3.5 w-3.5" />
                  {project.canarySecret}
                </span>

                <Link
                  to={`/projects/${project._id}`}
                  className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800"
                >
                  Open Studio <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
