import Link from 'next/link';
import {
  ArrowRight,
  MessageSquare,
  Image as ImageIcon,
  ScanSearch,
  Mic,
  Bot,
  Clock,
  FileText,
} from 'lucide-react';
import { MainLayout } from '@/components/layout/MainLayout';

const featureCards = [
  {
    title: 'AI Chatbot',
    description: 'Chat with AI models',
    href: '/chatbot',
    icon: MessageSquare,
    iconBg: 'bg-indigo-100 text-indigo-600',
  },
  {
    title: 'Image Generator',
    description: 'Create images with AI',
    href: '/image-generator',
    icon: ImageIcon,
    iconBg: 'bg-sky-100 text-sky-600',
  },
  {
    title: 'AI Analyzer',
    description: 'Analyze images & PDFs',
    href: '/ai-analyzer',
    icon: ScanSearch,
    iconBg: 'bg-rose-100 text-rose-600',
  },
  {
    title: 'Voice Assistant',
    description: 'Speech-to-text & more',
    href: '/voice-assistant',
    icon: Mic,
    iconBg: 'bg-emerald-100 text-emerald-600',
  },
  {
    title: 'AI Agent',
    description: 'Build intelligent agents',
    href: '/ai-agent',
    icon: Bot,
    iconBg: 'bg-violet-100 text-violet-600',
  },
];

const recentActivities = [
  {
    title: 'Chat: AI Agent Basics',
    time: '2 min ago',
    icon: MessageSquare,
    iconBg: 'bg-indigo-100 text-indigo-600',
  },
  {
    title: 'Generated Image',
    time: '15 min ago',
    icon: ImageIcon,
    iconBg: 'bg-sky-100 text-sky-600',
  },
  {
    title: 'Analyzed PDF',
    time: '32 min ago',
    icon: FileText,
    iconBg: 'bg-rose-100 text-rose-600',
  },
  {
    title: 'Voice to Text',
    time: '1 hour ago',
    icon: Mic,
    iconBg: 'bg-amber-100 text-amber-600',
  },
];

export default function HomePage() {
  return (
    <MainLayout>
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-white/80 bg-white/75 px-6 py-8 shadow-lg shadow-indigo-500/5 backdrop-blur-xl md:px-10 md:py-10">
          <div className="relative z-10 flex flex-col justify-between gap-8 md:flex-row md:items-center">
            <div className="max-w-lg space-y-3.5">
              <p className="text-xs font-medium text-slate-600">
                Hi Mohamed Imthiyaz 👋
              </p>

              <h1 className="text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">
                Welcome to{' '}
                <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-500 bg-clip-text text-transparent">
                  AI Lab
                </span>
              </h1>

              <p className="text-sm leading-relaxed text-slate-600">
                Your all-in-one AI playground to chat, create, analyze, speak,
                and build intelligent agents.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/chatbot"
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-500 px-6 py-2.5 text-sm font-medium text-white shadow-md shadow-indigo-500/25 transition-all hover:brightness-110"
                >
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/ai-agent"
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:bg-slate-50"
                >
                  Explore Tools
                </Link>
              </div>
            </div>

            {/* Waving 3D-style Robot Mascot */}
            <div className="relative flex h-40 w-52 shrink-0 items-center justify-center self-center">
              <div className="absolute h-36 w-36 rounded-full bg-gradient-to-br from-indigo-300/35 via-violet-300/35 to-sky-300/35 blur-2xl" />
              <div className="relative flex h-32 w-32 flex-col items-center justify-center rounded-3xl border border-white bg-white/90 shadow-xl shadow-indigo-500/15">
                <div className="flex h-16 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 shadow-inner">
                  <Bot className="h-9 w-9 text-white" />
                </div>
                <span className="mt-2 text-[11px] font-bold tracking-widest text-indigo-600">
                  AI LAB ✨
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 5 Horizontal Tool Pills */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {featureCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                href={card.href}
                className="group flex items-center gap-3 rounded-2xl border border-white/80 bg-white/80 p-3.5 shadow-xs backdrop-blur-md transition-all hover:-translate-y-0.5 hover:bg-white hover:shadow-md"
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.iconBg}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-xs font-semibold text-slate-900 group-hover:text-indigo-600">
                    {card.title}
                  </h2>
                  <p className="truncate text-[11px] text-slate-500">
                    {card.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </section>

        {/* Recent Activity */}
        <section className="rounded-2xl border border-white/80 bg-white/80 p-5 shadow-xs backdrop-blur-md">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-indigo-600" />
              <h2 className="text-sm font-semibold text-slate-900">
                Recent Activity
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              View All
              <ArrowRight className="h-3.5 w-3.5" />
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {recentActivities.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-center gap-3 rounded-xl border border-slate-100 bg-white/90 p-3 shadow-xs"
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${item.iconBg}`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-slate-800">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {item.time}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </MainLayout>
  );
}
