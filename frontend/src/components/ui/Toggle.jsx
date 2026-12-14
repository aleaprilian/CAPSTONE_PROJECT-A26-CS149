import * as Switch from '@radix-ui/react-switch';

// Saklar (switch) berbasis Radix UI Switch dengan aksesibilitas role="switch".
export default function Toggle({ checked, onChange, disabled = false, idLabel, idDeskripsi }) {
  return (
    <Switch.Root
      checked={Boolean(checked)}
      onCheckedChange={onChange}
      disabled={disabled}
      aria-labelledby={idLabel}
      aria-describedby={idDeskripsi}
      className="relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:bg-blue-600 data-[state=unchecked]:bg-slate-300"
    >
      <Switch.Thumb className="block h-5 w-5 rounded-full bg-[#ffffff] shadow transition-transform data-[state=checked]:translate-x-[26px] data-[state=unchecked]:translate-x-1" />
    </Switch.Root>
  );
}
