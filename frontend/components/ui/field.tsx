import { Input } from './input';
import { Textarea } from './textarea';

interface FieldProps {
  id: string;
  label: string;
  type?: string;
  value: string | number;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  helper?: string;
  rows?: number;
}

export function Field({
  label,
  type = 'text',
  onChange,
  error,
  helper,
  rows,
  ...props
}: FieldProps) {
  const descriptionId = error || helper ? props.id + '-description' : undefined;
  const control = {
    ...props,
    'aria-invalid': !!error,
    'aria-describedby': descriptionId,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange(e.target.value),
  };
  return (
    <div className="grid gap-2">
      <label className="text-sm font-medium" htmlFor={props.id}>
        {label}
        {props.required && (
          <span aria-hidden="true" className="ml-1 text-danger">
            *
          </span>
        )}
      </label>
      {type === 'textarea' ? (
        <Textarea {...control} rows={rows} />
      ) : (
        <Input {...control} type={type} />
      )}
      {descriptionId && (
        <p
          id={descriptionId}
          className={error ? 'text-sm text-danger' : 'text-sm text-muted-foreground'}
        >
          {error || helper}
        </p>
      )}
    </div>
  );
}
