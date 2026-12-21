import { Toaster as Sonner, type ToasterProps } from 'sonner';

export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-center"
      toastOptions={{ classNames: { toast: '!rounded-lg !border !shadow-md !text-[13px]' } }}
      {...props}
    />
  );
}
