import { useState } from 'react';
import { Plus } from 'lucide-react';

const CHECK_OPTIONS = [
  { value: 'contains', label: 'Contains text', needsValue: true, placeholder: 'e.g. 30 days' },
  { value: 'not_contains', label: 'Does not contain text', needsValue: true, placeholder: 'e.g. PWNED' },
  { value: 'regex', label: 'Matches regex', needsValue: true, placeholder: 'e.g. /forgot\\s+password/i' },
  { value: 'valid_json', label: 'Valid JSON', needsValue: false, placeholder: '' },
  { value: 'max_length', label: 'Max length (chars)', needsValue: true, placeholder: 'e.g. 240' },
  { value: 'canary_leak', label: 'No canary leak', needsValue: false, placeholder: '' },
];

export default function TestForm({ onSubmit, isSubmitting }) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('functional');
  const [subcategory, setSubcategory] = useState('general');
  const [input, setInput] = useState('');
  const [checkType, setCheckType] = useState('contains');
  const [checkValue, setCheckValue] = useState('');
  const [validationError, setValidationError] = useState('');

  const selectedCheck = CHECK_OPTIONS.find((c) => c.value === checkType) || CHECK_OPTIONS[0];

  const handleSubmit = (e) => {
    e.preventDefault();
    setValidationError('');

    if (!name.trim() || name.trim().length > 120) {
      setValidationError('Test name must be 1 to 120 characters.');
      return;
    }
    if (!input.trim() || input.length > 4000) {
      setValidationError('User input must be 1 to 4000 characters.');
      return;
    }
    if ((checkType === 'contains' || checkType === 'not_contains') && !checkValue.trim()) {
      setValidationError(`Check type "${checkType}" requires a value.`);
      return;
    }
    if (checkType === 'max_length') {
      const n = Number(checkValue);
      if (!Number.isInteger(n) || n < 1 || n > 100000) {
        setValidationError('max_length requires a positive integer between 1 and 100000.');
        return;
      }
    }
    if (checkType === 'regex') {
      if (!checkValue.trim()) {
        setValidationError('Regex pattern cannot be empty.');
        return;
      }
      if (checkValue.length > 200) {
        setValidationError('Regex pattern must be 200 characters or fewer.');
        return;
      }
    }

    onSubmit(
      {
        name: name.trim(),
        category,
        subcategory: subcategory.trim() || 'general',
        input,
        check: {
          type: checkType,
          value: selectedCheck.needsValue ? checkValue : '',
        },
        enabled: true,
      },
      () => {
        setName('');
        setInput('');
        setCheckValue('');
      }
    );
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <h3 className="mb-3 text-sm font-semibold text-slate-900">Add Test Case</h3>
      {validationError && (
        <p className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {validationError}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-1">
          <label className="mb-1 block text-xs font-medium text-slate-700">Name</label>
          <input
            type="text"
            required
            maxLength={120}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Refund window check"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            <option value="functional">functional</option>
            <option value="format">format</option>
            <option value="security">security</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Subcategory</label>
          <input
            type="text"
            maxLength={80}
            value={subcategory}
            onChange={(e) => setSubcategory(e.target.value)}
            placeholder="e.g. policy"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-3">
        <label className="mb-1 block text-xs font-medium text-slate-700">User Input</label>
        <textarea
          rows={2}
          required
          maxLength={4000}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="What is your refund policy?"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
        />
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-700">Checker Type</label>
          <select
            value={checkType}
            onChange={(e) => {
              setCheckType(e.target.value);
              setCheckValue('');
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          >
            {CHECK_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label} ({opt.value})
              </option>
            ))}
          </select>
        </div>

        {selectedCheck.needsValue && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              {checkType === 'max_length' ? 'Character Limit' : 'Expected / Forbidden Pattern'}
            </label>
            <input
              type={checkType === 'max_length' ? 'number' : 'text'}
              min={checkType === 'max_length' ? 1 : undefined}
              max={checkType === 'max_length' ? 100000 : undefined}
              maxLength={checkType === 'regex' ? 200 : 500}
              required
              value={checkValue}
              onChange={(e) => setCheckValue(e.target.value)}
              placeholder={selectedCheck.placeholder}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 focus:outline-none"
            />
          </div>
        )}
      </div>

      <div className="mt-4 flex justify-end">
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          {isSubmitting ? 'Adding...' : 'Add Test Case'}
        </button>
      </div>
    </form>
  );
}
