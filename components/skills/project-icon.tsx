import {
  Ban,
  Bird,
  Box,
  Braces,
  CalendarDays,
  ChartGantt,
  Clapperboard,
  Cpu,
  Droplets,
  Eye,
  Gem,
  LockKeyhole,
  type LucideIcon,
  MessagesSquare,
  Mic,
  Microscope,
  NotebookPen,
  Palette,
  Paperclip,
  Rainbow,
  SearchCheck,
  ShieldCheck,
  Sofa,
  Sparkles,
  Video,
  Volume2,
  Webhook,
} from 'lucide-react'
import { cn } from '@/lib/utils'

/* One icon per project, picked to match the symbol the library itself uses for it. */
const ICONS: Record<string, LucideIcon> = {
  ECC: Cpu,
  Sellbird: Bird,
  Paperclip: Paperclip,
  'Open Generative AI': Clapperboard,
  Hallmark: Palette,
  Impeccable: Sparkles,
  Anatomy: Microscope,
  Unslop: Ban,
  Ponytail: Sofa,
  'Security Audit Skill': ShieldCheck,
  'Matt Pocock Skills': Braces,
  AppFlowy: NotebookPen,
  OpenProject: ChartGantt,
  'Cal.diy': CalendarDays,
  Chatwoot: MessagesSquare,
  Cap: Video,
  OpenWhispr: LockKeyhole,
  'Open SEO': SearchCheck,
  'Claude Eyes': Eye,
  VoiceStudio: Mic,
  Earshot: Volume2,
  'React Three Fiber': Box,
  'Liquid Glass JS': Gem,
  ShaderGradient: Rainbow,
  'Liquid Logo': Droplets,
  'Public APIs': Webhook,
}

/** The project's icon on a lit glass tile. */
export function ProjectIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Sparkles
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative isolate grid size-12 shrink-0 place-items-center overflow-hidden rounded-2xl border border-primary/25 bg-[radial-gradient(circle_at_30%_20%,color-mix(in_oklch,var(--primary)_38%,transparent),color-mix(in_oklch,var(--primary)_6%,transparent)_72%)] shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_10px_30px_-12px_var(--primary)] transition-[transform,box-shadow] duration-500',
        className,
      )}
    >
      <span className="absolute inset-x-2 top-0 -z-10 h-1/2 rounded-b-full bg-white/[0.06] blur-[2px]" />
      <Icon className="size-[22px] text-primary drop-shadow-[0_0_8px_var(--primary)]" strokeWidth={1.75} />
    </span>
  )
}
