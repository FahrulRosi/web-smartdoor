import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, ...props }, ref) => {
    return (
      <div className="w-full mb-4">
        <label className="block text-xs font-bold text-cyber-neonBlue mb-1.5 tracking-widest uppercase">
          {label}
        </label>
        <input
          ref={ref}
          {...props}
          className={`w-full px-4 py-2.5 bg-slate-950/80 border ${
            error ? 'border-cyber-neonRed shadow-neonRed' : 'border-cyber-border'
          } rounded-lg text-white font-mono placeholder-slate-600 focus:outline-none focus:border-cyber-neonBlue focus:ring-1 focus:ring-cyber-neonBlue transition-all duration-300`}
        />
        {error && <p className="text-cyber-neonRed text-xs mt-1 font-semibold tracking-wide">{error}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';