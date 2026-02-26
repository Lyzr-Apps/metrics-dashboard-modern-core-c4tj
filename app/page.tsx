'use client'

import React, { useState, useCallback, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Switch } from '@/components/ui/switch'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Progress } from '@/components/ui/progress'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  HiOutlineChartBar,
  HiOutlineDocumentReport,
  HiOutlineCog,
  HiOutlineMail,
  HiOutlineChat,
  HiOutlineCalendar,
  HiOutlineUserGroup,
  HiArrowUp,
  HiArrowDown,
  HiOutlineRefresh,
  HiOutlineCheck,
  HiOutlineExclamation,
  HiOutlineInformationCircle,
  HiOutlineBell,
  HiOutlineX,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineClock,
  HiOutlinePaperAirplane
} from 'react-icons/hi'

// ============================
// Constants
// ============================

const METRICS_ORCHESTRATOR_ID = '69a035e2c6a798eabfb32aba'
const REPORT_NOTIFICATION_ID = '69a035e346d462ee9ae704b9'

// ============================
// Types
// ============================

interface MetricsResponse {
  overall_productivity_score?: number
  email_summary?: string
  slack_summary?: string
  calendar_summary?: string
  teams_summary?: string
  email_volume?: number
  slack_messages?: number
  meetings_count?: number
  teams_messages?: number
  avg_response_time?: number
  meeting_hours?: number
  free_time_pct?: number
  engagement_rate?: number
  trends?: string
  anomalies?: string
  recommendations?: string
  date_range?: string
  text?: string
}

interface ReportResponse {
  report_title?: string
  report_content?: string
  delivery_status?: string
  delivery_channel?: string
  channel_name?: string
  delivered_at?: string
  metrics_included?: string
  date_range?: string
  summary?: string
  text?: string
}

interface DeliveryHistoryItem {
  title: string
  date: string
  channel: string
  delivery_channel: string
  status: string
}

// ============================
// Helpers
// ============================

const parseAgentResponse = (result: any) => {
  try {
    let data = result?.response?.result
    if (typeof data === 'string') {
      try {
        data = JSON.parse(data)
      } catch {
        return { text: data }
      }
    }
    if (!data || typeof data !== 'object') {
      data = result?.response
      if (typeof data === 'string') {
        try {
          data = JSON.parse(data)
        } catch {
          return { text: data }
        }
      }
    }
    return data || {}
  } catch {
    return {}
  }
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// ============================
// Sample Data
// ============================

const SAMPLE_METRICS: MetricsResponse = {
  overall_productivity_score: 78,
  email_summary: "You received 142 emails this week with an average response time of 2.3 hours. Most active threads were around project planning and client onboarding.",
  slack_summary: "267 messages sent across 12 channels. Peak activity on Monday and Wednesday. #engineering and #product were the most active channels.",
  calendar_summary: "18 meetings scheduled totaling 14.5 hours. 3 meetings had scheduling conflicts. 62% of your time was available for focused work.",
  teams_summary: "89 messages in Microsoft Teams across 5 channels. Team standup participation was 100%. Most active in #general and #project-alpha.",
  email_volume: 142,
  slack_messages: 267,
  meetings_count: 18,
  teams_messages: 89,
  avg_response_time: 2.3,
  meeting_hours: 14.5,
  free_time_pct: 62,
  engagement_rate: 84,
  trends: "1. Email volume increased 12% compared to last week\n2. Slack engagement is trending upward with 15% more reactions\n3. Meeting time decreased by 8%, indicating better calendar management\n4. Teams adoption growing steadily with 20% more cross-team messages",
  anomalies: "1. Unusually high email volume on Thursday (47 emails) - likely due to product launch\n2. No Slack activity between 2-4 PM on Tuesday - possible outage or team offsite\n3. Three back-to-back meetings on Wednesday exceeding 4 hours",
  recommendations: "1. Consider batching email responses to reduce context switching\n2. Block 2-hour focus time slots on heavy meeting days\n3. Move recurring standups to async Slack updates to free 2.5 hours/week\n4. Set up email filters for low-priority notifications\n5. Use Teams threads more to reduce channel noise",
  date_range: "Feb 19 - Feb 26, 2026"
}

// ============================
// Sparkline Component
// ============================

function Sparkline({ values, color }: { values: number[]; color: string }) {
  const max = Math.max(...values, 1)
  return (
    <div className="flex items-end gap-[3px] h-8">
      {values.map((v, i) => (
        <div
          key={i}
          className="sparkline-bar rounded-sm w-[4px] min-h-[2px]"
          style={{
            height: `${Math.max((v / max) * 100, 8)}%`,
            backgroundColor: color,
            opacity: 0.4 + (i / values.length) * 0.6
          }}
        />
      ))}
    </div>
  )
}

// ============================
// Metric Card Component
// ============================

function MetricCard({
  icon,
  label,
  value,
  delta,
  sparklineData,
  color,
  loading
}: {
  icon: React.ReactNode
  label: string
  value: number
  delta: number
  sparklineData: number[]
  color: string
  loading: boolean
}) {
  if (loading) {
    return (
      <Card className="glass-card overflow-hidden">
        <CardContent className="p-5">
          <div className="flex items-start justify-between mb-3">
            <div className="skeleton-shimmer rounded-[0.875rem] h-10 w-10" />
            <div className="skeleton-shimmer rounded-md h-6 w-16" />
          </div>
          <div className="skeleton-shimmer rounded-md h-8 w-24 mb-2" />
          <div className="skeleton-shimmer rounded-md h-4 w-20 mb-3" />
          <div className="skeleton-shimmer rounded-md h-8 w-full" />
        </CardContent>
      </Card>
    )
  }

  const isPositive = delta >= 0

  return (
    <Card className="glass-card overflow-hidden transition-all duration-300 hover:shadow-lg">
      <CardContent className="p-5">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center justify-center h-10 w-10 rounded-[0.875rem] bg-primary/10 text-primary">
            {icon}
          </div>
          <Badge variant="secondary" className="text-xs font-medium">
            {label}
          </Badge>
        </div>
        <div className="text-2xl font-semibold tracking-tight text-foreground mb-1">
          {value.toLocaleString()}
        </div>
        <div className="flex items-center gap-1 mb-3">
          {isPositive ? (
            <HiArrowUp className="h-3.5 w-3.5 text-green-600" />
          ) : (
            <HiArrowDown className="h-3.5 w-3.5 text-red-500" />
          )}
          <span className={`text-xs font-medium ${isPositive ? 'text-green-600' : 'text-red-500'}`}>
            {Math.abs(delta)}%
          </span>
          <span className="text-xs text-muted-foreground ml-1">vs last period</span>
        </div>
        <Sparkline values={sparklineData} color={color} />
      </CardContent>
    </Card>
  )
}

// ============================
// Insight Card Component
// ============================

function InsightCard({ text, severity }: { text: string; severity: 'critical' | 'info' | 'positive' }) {
  const getConfig = () => {
    if (severity === 'critical') {
      return {
        bg: 'bg-red-50',
        border: 'border-red-200',
        textColor: 'text-red-700',
        icon: <HiOutlineExclamation className="h-4 w-4 text-red-500" />,
        badgeBg: 'bg-red-100 text-red-700',
        badgeLabel: 'Anomaly'
      }
    }
    if (severity === 'positive') {
      return {
        bg: 'bg-green-50',
        border: 'border-green-200',
        textColor: 'text-green-700',
        icon: <HiOutlineCheck className="h-4 w-4 text-green-500" />,
        badgeBg: 'bg-green-100 text-green-700',
        badgeLabel: 'Recommendation'
      }
    }
    return {
      bg: 'bg-blue-50',
      border: 'border-blue-200',
      textColor: 'text-blue-700',
      icon: <HiOutlineInformationCircle className="h-4 w-4 text-blue-500" />,
      badgeBg: 'bg-blue-100 text-blue-700',
      badgeLabel: 'Trend'
    }
  }

  const config = getConfig()

  return (
    <div className={`p-3 rounded-[0.875rem] border ${config.bg} ${config.border} transition-all duration-200 hover:shadow-sm`}>
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 flex-shrink-0">{config.icon}</div>
        <div className="flex-1 min-w-0">
          <Badge className={`text-[10px] mb-1.5 ${config.badgeBg} border-0`}>
            {config.badgeLabel}
          </Badge>
          <p className={`text-xs leading-relaxed ${config.textColor}`}>{text}</p>
        </div>
      </div>
    </div>
  )
}

// ============================
// CSS Bar Chart Component
// ============================

function BarChart({ data, activeSources }: { data: MetricsResponse | null; activeSources: string[] }) {
  const sources = [
    { key: 'email', label: 'Email', value: data?.email_volume ?? 0, color: 'hsl(142, 76%, 26%)' },
    { key: 'slack', label: 'Slack', value: data?.slack_messages ?? 0, color: 'hsl(160, 60%, 30%)' },
    { key: 'calendar', label: 'Calendar', value: data?.meetings_count ?? 0, color: 'hsl(100, 50%, 40%)' },
    { key: 'teams', label: 'Teams', value: data?.teams_messages ?? 0, color: 'hsl(180, 55%, 35%)' }
  ].filter(s => activeSources.includes(s.key))

  const maxVal = Math.max(...sources.map(s => s.value), 1)

  return (
    <div className="space-y-3">
      {sources.map(source => (
        <div key={source.key} className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">{source.label}</span>
            <span className="text-muted-foreground">{source.value.toLocaleString()}</span>
          </div>
          <div className="h-6 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700 ease-out"
              style={{
                width: `${Math.max((source.value / maxVal) * 100, 4)}%`,
                backgroundColor: source.color
              }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

// ============================
// Status Banner Component
// ============================

function StatusBanner({ type, message, onDismiss }: { type: 'success' | 'error' | 'info'; message: string; onDismiss: () => void }) {
  const getConfig = () => {
    if (type === 'success') {
      return {
        bg: 'bg-green-50 border-green-200',
        textColor: 'text-green-800',
        icon: <HiOutlineCheck className="h-4 w-4 text-green-600" />
      }
    }
    if (type === 'error') {
      return {
        bg: 'bg-red-50 border-red-200',
        textColor: 'text-red-800',
        icon: <HiOutlineExclamation className="h-4 w-4 text-red-600" />
      }
    }
    return {
      bg: 'bg-blue-50 border-blue-200',
      textColor: 'text-blue-800',
      icon: <HiOutlineInformationCircle className="h-4 w-4 text-blue-600" />
    }
  }

  const c = getConfig()

  return (
    <div className={`flex items-center gap-3 p-3 rounded-[0.875rem] border ${c.bg} mb-4`}>
      {c.icon}
      <p className={`text-sm flex-1 ${c.textColor}`}>{message}</p>
      <button onClick={onDismiss} className="text-muted-foreground hover:text-foreground transition-colors">
        <HiOutlineX className="h-4 w-4" />
      </button>
    </div>
  )
}

// ============================
// Parse Insights from text
// ============================

function parseInsights(text: string | undefined, severity: 'critical' | 'info' | 'positive'): { text: string; severity: 'critical' | 'info' | 'positive' }[] {
  if (!text) return []
  return text
    .split('\n')
    .map(line => line.replace(/^\d+\.\s*/, '').replace(/^[-*]\s*/, '').trim())
    .filter(line => line.length > 0)
    .map(line => ({ text: line, severity }))
}

// ============================
// ErrorBoundary
// ============================

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================
// Main Page Component
// ============================

export default function Page() {
  // Navigation
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'reports' | 'settings'>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Sample data toggle
  const [showSampleData, setShowSampleData] = useState(false)

  // Dashboard states
  const [metricsData, setMetricsData] = useState<MetricsResponse | null>(null)
  const [isCollecting, setIsCollecting] = useState(false)
  const [lastSynced, setLastSynced] = useState<string | null>(null)
  const [collectError, setCollectError] = useState<string | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [dateRangeChip, setDateRangeChip] = useState('7d')
  const [activeSources, setActiveSources] = useState<string[]>(['email', 'slack', 'calendar', 'teams'])

  // Reports states
  const [reportTitle, setReportTitle] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [datePreset, setDatePreset] = useState<string>('7d')
  const [selectedMetrics, setSelectedMetrics] = useState<string[]>(['email', 'slack', 'calendar', 'teams'])
  const [deliveryChannel, setDeliveryChannel] = useState<string>('slack')
  const [channelName, setChannelName] = useState('')
  const [recipients, setRecipients] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [reportResult, setReportResult] = useState<ReportResponse | null>(null)
  const [reportError, setReportError] = useState<string | null>(null)
  const [deliveryHistory, setDeliveryHistory] = useState<DeliveryHistoryItem[]>([])
  const [reportSuccessBanner, setReportSuccessBanner] = useState<string | null>(null)

  // Settings states
  const [autoDigest, setAutoDigest] = useState(false)
  const [defaultChannel, setDefaultChannel] = useState('slack')
  const [defaultRecipients, setDefaultRecipients] = useState('')

  // Effective data (real or sample)
  const effectiveMetrics = showSampleData ? SAMPLE_METRICS : metricsData

  // Date preset logic
  const applyDatePreset = useCallback((preset: string) => {
    setDatePreset(preset)
    const now = new Date()
    const endStr = now.toISOString().split('T')[0]
    setEndDate(endStr)
    if (preset === '7d') {
      const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      setStartDate(start.toISOString().split('T')[0])
    } else if (preset === '30d') {
      const start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
      setStartDate(start.toISOString().split('T')[0])
    }
  }, [])

  // Initialize date preset
  useEffect(() => {
    applyDatePreset('7d')
  }, [applyDatePreset])

  // Collect & Analyze handler
  const handleCollectAnalyze = useCallback(async () => {
    setIsCollecting(true)
    setCollectError(null)
    setActiveAgentId(METRICS_ORCHESTRATOR_ID)

    try {
      const periodLabel = dateRangeChip === '7d' ? '7 days' : dateRangeChip === '30d' ? '30 days' : '90 days'
      const message = `Collect and analyze all performance metrics from Gmail, Slack, Google Calendar, and Microsoft Teams for the last ${periodLabel}. Provide unified insights with trend analysis, anomalies, and actionable recommendations.`
      const result = await callAIAgent(message, METRICS_ORCHESTRATOR_ID)

      if (result.success) {
        const data = parseAgentResponse(result)
        setMetricsData(data as MetricsResponse)
        setLastSynced(new Date().toLocaleString())
      } else {
        setCollectError(result.error || 'Failed to collect metrics. Please try again.')
      }
    } catch (err: any) {
      setCollectError(err?.message || 'An unexpected error occurred.')
    }

    setActiveAgentId(null)
    setIsCollecting(false)
  }, [dateRangeChip])

  // Generate & Deliver Report handler
  const handleGenerateReport = useCallback(async () => {
    setIsGenerating(true)
    setReportError(null)
    setReportResult(null)
    setReportSuccessBanner(null)
    setActiveAgentId(REPORT_NOTIFICATION_ID)

    try {
      const message = `Generate a performance report with the following parameters:
- Report Title: ${reportTitle || 'Performance Report'}
- Date Range: ${startDate} to ${endDate}
- Metrics to Include: ${selectedMetrics.join(', ')}
- Delivery Channel: ${deliveryChannel}
- Channel Name: ${channelName}
- Recipients: ${recipients}

Please compile the report and deliver it to the specified channel.`

      const result = await callAIAgent(message, REPORT_NOTIFICATION_ID)

      if (result.success) {
        const data = parseAgentResponse(result) as ReportResponse
        setReportResult(data)
        setReportSuccessBanner(
          `Report "${data?.report_title || reportTitle || 'Performance Report'}" delivered to ${data?.channel_name || channelName || 'channel'} via ${data?.delivery_channel || deliveryChannel}.`
        )
        setDeliveryHistory(prev => [{
          title: data?.report_title || reportTitle || 'Performance Report',
          date: new Date().toLocaleString(),
          channel: data?.channel_name || channelName || '--',
          delivery_channel: data?.delivery_channel || deliveryChannel,
          status: data?.delivery_status || 'Delivered'
        }, ...prev])
      } else {
        setReportError(result.error || 'Failed to generate report. Please try again.')
      }
    } catch (err: any) {
      setReportError(err?.message || 'An unexpected error occurred.')
    }

    setActiveAgentId(null)
    setIsGenerating(false)
  }, [reportTitle, startDate, endDate, selectedMetrics, deliveryChannel, channelName, recipients])

  // Toggle metric selection in reports
  const toggleMetric = useCallback((metric: string) => {
    setSelectedMetrics(prev =>
      prev.includes(metric)
        ? prev.filter(m => m !== metric)
        : [...prev, metric]
    )
  }, [])

  // Toggle source in dashboard chart
  const toggleSource = useCallback((source: string) => {
    setActiveSources(prev =>
      prev.includes(source)
        ? prev.filter(s => s !== source)
        : [...prev, source]
    )
  }, [])

  // Sparkline data generation (deterministic from value)
  const generateSparkline = (base: number): number[] => {
    const data: number[] = []
    for (let i = 0; i < 10; i++) {
      const variation = base * (0.6 + (((i * 7 + 3) % 11) / 11) * 0.8)
      data.push(Math.round(variation))
    }
    return data
  }

  // Navigation items
  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: <HiOutlineChartBar className="h-5 w-5" /> },
    { id: 'reports' as const, label: 'Reports', icon: <HiOutlineDocumentReport className="h-5 w-5" /> },
    { id: 'settings' as const, label: 'Settings', icon: <HiOutlineCog className="h-5 w-5" /> }
  ]

  // Agent info
  const agents = [
    { id: METRICS_ORCHESTRATOR_ID, name: 'Metrics Orchestrator', purpose: 'Coordinates data collection & analysis' },
    { id: REPORT_NOTIFICATION_ID, name: 'Report & Notification', purpose: 'Generates & delivers reports' }
  ]

  // Insights parsing
  const allInsights = [
    ...parseInsights(effectiveMetrics?.anomalies, 'critical'),
    ...parseInsights(effectiveMetrics?.trends, 'info'),
    ...parseInsights(effectiveMetrics?.recommendations, 'positive')
  ]

  // Integration list for settings
  const integrations = [
    { name: 'Gmail', icon: <HiOutlineMail className="h-5 w-5" />, description: 'Email volume, response times, thread counts' },
    { name: 'Slack', icon: <HiOutlineChat className="h-5 w-5" />, description: 'Channel activity, message frequency, engagement' },
    { name: 'Google Calendar', icon: <HiOutlineCalendar className="h-5 w-5" />, description: 'Meeting frequency, duration, free/busy ratios' },
    { name: 'Microsoft Teams', icon: <HiOutlineUserGroup className="h-5 w-5" />, description: 'Channel messages, chat activity, collaboration' }
  ]

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* ============================
            Sidebar
        ============================ */}
        <aside
          className={`fixed left-0 top-0 h-full z-30 flex flex-col border-r border-border bg-card transition-all duration-300 ${sidebarCollapsed ? 'w-16' : 'w-60'}`}
        >
          {/* Logo */}
          <div className="flex items-center gap-3 px-4 py-5 border-b border-border min-h-[64px]">
            <div className="flex items-center justify-center h-8 w-8 rounded-[0.875rem] bg-primary text-primary-foreground flex-shrink-0">
              <HiOutlineChartBar className="h-4 w-4" />
            </div>
            {!sidebarCollapsed && (
              <span className="text-lg font-semibold tracking-tight text-foreground">MetricsPulse</span>
            )}
          </div>

          {/* Nav Items */}
          <nav className="flex-1 p-3 space-y-1">
            {navItems.map(item => (
              <TooltipProvider key={item.id}>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <button
                      onClick={() => setActiveScreen(item.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[0.875rem] text-sm font-medium transition-all duration-200 ${activeScreen === item.id ? 'bg-primary text-primary-foreground shadow-md' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
                    >
                      <span className="flex-shrink-0">{item.icon}</span>
                      {!sidebarCollapsed && <span>{item.label}</span>}
                    </button>
                  </TooltipTrigger>
                  {sidebarCollapsed && (
                    <TooltipContent side="right">
                      <p>{item.label}</p>
                    </TooltipContent>
                  )}
                </Tooltip>
              </TooltipProvider>
            ))}
          </nav>

          {/* Collapse Toggle */}
          <div className="p-3 border-t border-border">
            <button
              onClick={() => setSidebarCollapsed(prev => !prev)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[0.875rem] text-sm text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              {sidebarCollapsed ? <HiOutlineChevronRight className="h-4 w-4" /> : <HiOutlineChevronLeft className="h-4 w-4" />}
              {!sidebarCollapsed && <span>Collapse</span>}
            </button>
          </div>
        </aside>

        {/* ============================
            Main Content
        ============================ */}
        <main className={`flex-1 transition-all duration-300 ${sidebarCollapsed ? 'ml-16' : 'ml-60'}`}>
          {/* Top Header */}
          <header className="sticky top-0 z-20 bg-background/80 backdrop-blur-md border-b border-border">
            <div className="flex items-center justify-between px-6 py-3">
              <div className="flex items-center gap-3">
                <h1 className="text-lg font-semibold tracking-tight">
                  {activeScreen === 'dashboard' && 'Dashboard'}
                  {activeScreen === 'reports' && 'Reports'}
                  {activeScreen === 'settings' && 'Settings'}
                </h1>
                {lastSynced && activeScreen === 'dashboard' && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <HiOutlineClock className="h-3 w-3" />
                    Last synced: {lastSynced}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                {/* Sample Data Toggle */}
                <div className="flex items-center gap-2">
                  <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground cursor-pointer">Sample Data</Label>
                  <Switch
                    id="sample-toggle"
                    checked={showSampleData}
                    onCheckedChange={setShowSampleData}
                  />
                </div>
                {/* User Avatar */}
                <div className="flex items-center justify-center h-8 w-8 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                  MP
                </div>
              </div>
            </div>
          </header>

          <div className="p-6">
            {/* ============================
                Dashboard Screen
            ============================ */}
            {activeScreen === 'dashboard' && (
              <div className="space-y-6">
                {/* Error Banner */}
                {collectError && (
                  <StatusBanner
                    type="error"
                    message={collectError}
                    onDismiss={() => setCollectError(null)}
                  />
                )}

                {/* Top: CTA & Date Range */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    {(['7d', '30d', '90d'] as const).map(chip => (
                      <button
                        key={chip}
                        onClick={() => setDateRangeChip(chip)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${dateRangeChip === chip ? 'bg-primary text-primary-foreground shadow-sm' : 'bg-muted text-muted-foreground hover:bg-secondary'}`}
                      >
                        {chip === '7d' ? 'Last 7 Days' : chip === '30d' ? 'Last 30 Days' : 'Last 90 Days'}
                      </button>
                    ))}
                  </div>
                  <Button
                    onClick={handleCollectAnalyze}
                    disabled={isCollecting}
                    className="rounded-[0.875rem] shadow-md"
                  >
                    {isCollecting ? (
                      <><HiOutlineRefresh className="h-4 w-4 mr-2 animate-spin" /> Collecting...</>
                    ) : (
                      <><HiOutlineRefresh className="h-4 w-4 mr-2" /> Collect & Analyze</>
                    )}
                  </Button>
                </div>

                {/* Empty State */}
                {!effectiveMetrics && !isCollecting && (
                  <Card className="glass-card">
                    <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                      <div className="flex items-center justify-center h-16 w-16 rounded-full bg-primary/10 text-primary mb-4">
                        <HiOutlineChartBar className="h-8 w-8" />
                      </div>
                      <h3 className="text-lg font-semibold tracking-tight mb-2">No metrics collected yet</h3>
                      <p className="text-sm text-muted-foreground mb-6 max-w-md">
                        Click &quot;Collect & Analyze&quot; to fetch your performance data from Gmail, Slack, Google Calendar, and Microsoft Teams.
                      </p>
                      <Button
                        onClick={handleCollectAnalyze}
                        disabled={isCollecting}
                        className="rounded-[0.875rem]"
                      >
                        <HiOutlineRefresh className="h-4 w-4 mr-2" /> Collect & Analyze
                      </Button>
                    </CardContent>
                  </Card>
                )}

                {/* Metric Cards */}
                {(effectiveMetrics || isCollecting) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <MetricCard
                      icon={<HiOutlineMail className="h-5 w-5" />}
                      label="Email Volume"
                      value={effectiveMetrics?.email_volume ?? 0}
                      delta={12}
                      sparklineData={generateSparkline(effectiveMetrics?.email_volume ?? 50)}
                      color="hsl(142, 76%, 26%)"
                      loading={isCollecting && !effectiveMetrics}
                    />
                    <MetricCard
                      icon={<HiOutlineChat className="h-5 w-5" />}
                      label="Slack Messages"
                      value={effectiveMetrics?.slack_messages ?? 0}
                      delta={15}
                      sparklineData={generateSparkline(effectiveMetrics?.slack_messages ?? 100)}
                      color="hsl(160, 60%, 30%)"
                      loading={isCollecting && !effectiveMetrics}
                    />
                    <MetricCard
                      icon={<HiOutlineCalendar className="h-5 w-5" />}
                      label="Meetings"
                      value={effectiveMetrics?.meetings_count ?? 0}
                      delta={-8}
                      sparklineData={generateSparkline(effectiveMetrics?.meetings_count ?? 10)}
                      color="hsl(100, 50%, 40%)"
                      loading={isCollecting && !effectiveMetrics}
                    />
                    <MetricCard
                      icon={<HiOutlineUserGroup className="h-5 w-5" />}
                      label="Teams Messages"
                      value={effectiveMetrics?.teams_messages ?? 0}
                      delta={20}
                      sparklineData={generateSparkline(effectiveMetrics?.teams_messages ?? 40)}
                      color="hsl(180, 55%, 35%)"
                      loading={isCollecting && !effectiveMetrics}
                    />
                  </div>
                )}

                {/* Productivity Score + Secondary Metrics */}
                {effectiveMetrics && (
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <Card className="glass-card">
                      <CardContent className="p-5 flex flex-col items-center justify-center">
                        <span className="text-xs text-muted-foreground mb-2 font-medium">Productivity Score</span>
                        <div className="text-4xl font-semibold tracking-tight text-primary mb-2">
                          {effectiveMetrics?.overall_productivity_score ?? 0}
                        </div>
                        <Progress value={effectiveMetrics?.overall_productivity_score ?? 0} className="h-2 w-full" />
                      </CardContent>
                    </Card>
                    <Card className="glass-card">
                      <CardContent className="p-5 text-center">
                        <span className="text-xs text-muted-foreground font-medium">Avg Response Time</span>
                        <div className="text-2xl font-semibold tracking-tight mt-1">{effectiveMetrics?.avg_response_time ?? 0}h</div>
                      </CardContent>
                    </Card>
                    <Card className="glass-card">
                      <CardContent className="p-5 text-center">
                        <span className="text-xs text-muted-foreground font-medium">Meeting Hours</span>
                        <div className="text-2xl font-semibold tracking-tight mt-1">{effectiveMetrics?.meeting_hours ?? 0}h</div>
                      </CardContent>
                    </Card>
                    <Card className="glass-card">
                      <CardContent className="p-5 text-center">
                        <span className="text-xs text-muted-foreground font-medium">Free Time</span>
                        <div className="text-2xl font-semibold tracking-tight mt-1">{effectiveMetrics?.free_time_pct ?? 0}%</div>
                      </CardContent>
                    </Card>
                  </div>
                )}

                {/* Two Column: Trends + Insights */}
                {effectiveMetrics && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Trend Chart Panel */}
                    <Card className="glass-card">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base font-semibold tracking-tight">Activity Overview</CardTitle>
                        <CardDescription className="text-xs">Relative volume by source</CardDescription>
                      </CardHeader>
                      <CardContent>
                        {/* Source Toggle Chips */}
                        <div className="flex flex-wrap gap-2 mb-4">
                          {[
                            { key: 'email', label: 'Email', icon: <HiOutlineMail className="h-3 w-3" /> },
                            { key: 'slack', label: 'Slack', icon: <HiOutlineChat className="h-3 w-3" /> },
                            { key: 'calendar', label: 'Calendar', icon: <HiOutlineCalendar className="h-3 w-3" /> },
                            { key: 'teams', label: 'Teams', icon: <HiOutlineUserGroup className="h-3 w-3" /> }
                          ].map(source => (
                            <button
                              key={source.key}
                              onClick={() => toggleSource(source.key)}
                              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all duration-200 ${activeSources.includes(source.key) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-secondary'}`}
                            >
                              {source.icon}
                              {source.label}
                            </button>
                          ))}
                        </div>
                        <BarChart data={effectiveMetrics} activeSources={activeSources} />

                        {/* Engagement Rate */}
                        <Separator className="my-4" />
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-muted-foreground">Engagement Rate</span>
                          <span className="text-sm font-semibold">{effectiveMetrics?.engagement_rate ?? 0}%</span>
                        </div>

                        {/* Date Range */}
                        {effectiveMetrics?.date_range && (
                          <div className="flex items-center gap-1.5 mt-3 text-xs text-muted-foreground">
                            <HiOutlineClock className="h-3 w-3" />
                            {effectiveMetrics.date_range}
                          </div>
                        )}
                      </CardContent>
                    </Card>

                    {/* AI Insights Panel */}
                    <Card className="glass-card">
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base font-semibold tracking-tight">AI Insights</CardTitle>
                        <CardDescription className="text-xs">Trends, anomalies, and recommendations</CardDescription>
                      </CardHeader>
                      <CardContent className="p-0">
                        <ScrollArea className="h-[340px] px-6 pb-4 custom-scrollbar">
                          <div className="space-y-3">
                            {allInsights.length > 0 ? (
                              allInsights.map((insight, i) => (
                                <InsightCard key={i} text={insight.text} severity={insight.severity} />
                              ))
                            ) : (
                              <p className="text-sm text-muted-foreground text-center py-6">No insights available yet.</p>
                            )}
                          </div>
                        </ScrollArea>
                      </CardContent>
                    </Card>
                  </div>
                )}

                {/* Summaries Section */}
                {effectiveMetrics && (
                  <Card className="glass-card">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base font-semibold tracking-tight">Source Summaries</CardTitle>
                      <CardDescription className="text-xs">Detailed breakdown from each platform</CardDescription>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {[
                          { label: 'Email Summary', content: effectiveMetrics?.email_summary, icon: <HiOutlineMail className="h-4 w-4" /> },
                          { label: 'Slack Summary', content: effectiveMetrics?.slack_summary, icon: <HiOutlineChat className="h-4 w-4" /> },
                          { label: 'Calendar Summary', content: effectiveMetrics?.calendar_summary, icon: <HiOutlineCalendar className="h-4 w-4" /> },
                          { label: 'Teams Summary', content: effectiveMetrics?.teams_summary, icon: <HiOutlineUserGroup className="h-4 w-4" /> }
                        ].map((summary, i) => (
                          <div key={i} className="p-4 rounded-[0.875rem] bg-muted/50 border border-border">
                            <div className="flex items-center gap-2 mb-2">
                              <span className="text-primary">{summary.icon}</span>
                              <h4 className="text-sm font-semibold tracking-tight">{summary.label}</h4>
                            </div>
                            <div className="text-sm text-muted-foreground leading-relaxed">
                              {summary.content ? renderMarkdown(summary.content) : <span className="italic">No data</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Trends Detail */}
                {effectiveMetrics?.trends && (
                  <Card className="glass-card">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base font-semibold tracking-tight">Trends Analysis</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-sm text-foreground leading-relaxed">
                        {renderMarkdown(effectiveMetrics.trends)}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {/* ============================
                Reports Screen
            ============================ */}
            {activeScreen === 'reports' && (
              <div className="space-y-6">
                {/* Success Banner */}
                {reportSuccessBanner && (
                  <StatusBanner
                    type="success"
                    message={reportSuccessBanner}
                    onDismiss={() => setReportSuccessBanner(null)}
                  />
                )}

                {/* Error Banner */}
                {reportError && (
                  <StatusBanner
                    type="error"
                    message={reportError}
                    onDismiss={() => setReportError(null)}
                  />
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left: Configuration Form */}
                  <Card className="glass-card">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base font-semibold tracking-tight">Report Configuration</CardTitle>
                      <CardDescription className="text-xs">Set parameters for your performance report</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-5">
                      {/* Report Title */}
                      <div className="space-y-2">
                        <Label htmlFor="report-title" className="text-xs font-medium">Report Title</Label>
                        <Input
                          id="report-title"
                          placeholder="e.g., Weekly Performance Report"
                          value={reportTitle}
                          onChange={(e) => setReportTitle(e.target.value)}
                          className="rounded-[0.875rem]"
                        />
                      </div>

                      {/* Date Range Presets */}
                      <div className="space-y-2">
                        <Label className="text-xs font-medium">Date Range</Label>
                        <div className="flex items-center gap-2 mb-2">
                          {[
                            { key: '7d', label: 'Last 7 Days' },
                            { key: '30d', label: 'Last 30 Days' },
                            { key: 'custom', label: 'Custom' }
                          ].map(preset => (
                            <button
                              key={preset.key}
                              onClick={() => applyDatePreset(preset.key)}
                              className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all duration-200 ${datePreset === preset.key ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-secondary'}`}
                            >
                              {preset.label}
                            </button>
                          ))}
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label htmlFor="start-date" className="text-[10px] text-muted-foreground">Start Date</Label>
                            <Input
                              id="start-date"
                              type="date"
                              value={startDate}
                              onChange={(e) => { setStartDate(e.target.value); setDatePreset('custom') }}
                              className="rounded-[0.875rem]"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="end-date" className="text-[10px] text-muted-foreground">End Date</Label>
                            <Input
                              id="end-date"
                              type="date"
                              value={endDate}
                              onChange={(e) => { setEndDate(e.target.value); setDatePreset('custom') }}
                              className="rounded-[0.875rem]"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Metrics to Include */}
                      <div className="space-y-2">
                        <Label className="text-xs font-medium">Metrics to Include</Label>
                        <div className="grid grid-cols-2 gap-3">
                          {[
                            { key: 'email', label: 'Email', icon: <HiOutlineMail className="h-3.5 w-3.5" /> },
                            { key: 'slack', label: 'Slack', icon: <HiOutlineChat className="h-3.5 w-3.5" /> },
                            { key: 'calendar', label: 'Calendar', icon: <HiOutlineCalendar className="h-3.5 w-3.5" /> },
                            { key: 'teams', label: 'Teams', icon: <HiOutlineUserGroup className="h-3.5 w-3.5" /> }
                          ].map(metric => (
                            <label
                              key={metric.key}
                              className={`flex items-center gap-2.5 p-2.5 rounded-[0.875rem] border cursor-pointer transition-all duration-200 ${selectedMetrics.includes(metric.key) ? 'bg-primary/5 border-primary/30' : 'bg-muted/50 border-border hover:border-primary/20'}`}
                            >
                              <Checkbox
                                checked={selectedMetrics.includes(metric.key)}
                                onCheckedChange={() => toggleMetric(metric.key)}
                              />
                              <span className="text-primary">{metric.icon}</span>
                              <span className="text-xs font-medium">{metric.label}</span>
                            </label>
                          ))}
                        </div>
                      </div>

                      {/* Delivery Channel */}
                      <div className="space-y-2">
                        <Label htmlFor="delivery-channel" className="text-xs font-medium">Delivery Channel</Label>
                        <Select value={deliveryChannel} onValueChange={setDeliveryChannel}>
                          <SelectTrigger className="rounded-[0.875rem]">
                            <SelectValue placeholder="Select channel" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="slack">Slack</SelectItem>
                            <SelectItem value="teams">Microsoft Teams</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Channel Name */}
                      <div className="space-y-2">
                        <Label htmlFor="channel-name" className="text-xs font-medium">Channel Name</Label>
                        <Input
                          id="channel-name"
                          placeholder="e.g., #product-metrics"
                          value={channelName}
                          onChange={(e) => setChannelName(e.target.value)}
                          className="rounded-[0.875rem]"
                        />
                      </div>

                      {/* Recipients */}
                      <div className="space-y-2">
                        <Label htmlFor="recipients" className="text-xs font-medium">Recipients</Label>
                        <Input
                          id="recipients"
                          placeholder="e.g., team@company.com, @channel"
                          value={recipients}
                          onChange={(e) => setRecipients(e.target.value)}
                          className="rounded-[0.875rem]"
                        />
                      </div>

                      {/* Generate Button */}
                      <Button
                        onClick={handleGenerateReport}
                        disabled={isGenerating || selectedMetrics.length === 0}
                        className="w-full rounded-[0.875rem] shadow-md"
                      >
                        {isGenerating ? (
                          <><HiOutlineRefresh className="h-4 w-4 mr-2 animate-spin" /> Generating...</>
                        ) : (
                          <><HiOutlinePaperAirplane className="h-4 w-4 mr-2" /> Generate & Deliver Report</>
                        )}
                      </Button>
                    </CardContent>
                  </Card>

                  {/* Right: Report Preview */}
                  <Card className="glass-card">
                    <CardHeader className="pb-3">
                      <CardTitle className="text-base font-semibold tracking-tight">Report Preview</CardTitle>
                      <CardDescription className="text-xs">
                        {reportResult ? 'Generated report' : 'Preview updates as you configure'}
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      {isGenerating ? (
                        <div className="space-y-4">
                          <div className="skeleton-shimmer rounded-[0.875rem] h-6 w-3/4" />
                          <div className="skeleton-shimmer rounded-[0.875rem] h-4 w-1/2" />
                          <Separator />
                          <div className="skeleton-shimmer rounded-[0.875rem] h-4 w-full" />
                          <div className="skeleton-shimmer rounded-[0.875rem] h-4 w-5/6" />
                          <div className="skeleton-shimmer rounded-[0.875rem] h-4 w-4/5" />
                          <div className="skeleton-shimmer rounded-[0.875rem] h-4 w-full" />
                          <div className="skeleton-shimmer rounded-[0.875rem] h-4 w-3/4" />
                        </div>
                      ) : reportResult ? (
                        <ScrollArea className="h-[420px] custom-scrollbar">
                          <div className="space-y-4 pr-3">
                            {/* Report Title */}
                            <div>
                              <h3 className="text-lg font-semibold tracking-tight">{reportResult?.report_title ?? reportTitle ?? 'Performance Report'}</h3>
                              {reportResult?.date_range && (
                                <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                                  <HiOutlineClock className="h-3 w-3" />
                                  {reportResult.date_range}
                                </p>
                              )}
                            </div>

                            <Separator />

                            {/* Report Content */}
                            {reportResult?.report_content && (
                              <div className="text-foreground">
                                {renderMarkdown(reportResult.report_content)}
                              </div>
                            )}

                            {/* Text fallback */}
                            {!reportResult?.report_content && reportResult?.text && (
                              <div className="text-foreground">
                                {renderMarkdown(reportResult.text)}
                              </div>
                            )}

                            {/* Summary */}
                            {reportResult?.summary && (
                              <div className="p-3 rounded-[0.875rem] bg-primary/5 border border-primary/20">
                                <h4 className="text-xs font-semibold mb-1 text-primary">Summary</h4>
                                <p className="text-xs text-muted-foreground">{reportResult.summary}</p>
                              </div>
                            )}

                            {/* Delivery Info */}
                            <div className="p-3 rounded-[0.875rem] bg-muted/50 border border-border">
                              <h4 className="text-xs font-semibold mb-2">Delivery Details</h4>
                              <div className="space-y-1.5 text-xs">
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">Status</span>
                                  <Badge variant="secondary" className="text-[10px]">
                                    {reportResult?.delivery_status ?? 'Pending'}
                                  </Badge>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">Channel</span>
                                  <span className="font-medium capitalize">{reportResult?.delivery_channel ?? deliveryChannel}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-muted-foreground">Destination</span>
                                  <span className="font-medium">{reportResult?.channel_name ?? channelName ?? '--'}</span>
                                </div>
                                {reportResult?.delivered_at && (
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">Delivered At</span>
                                    <span className="font-medium">{reportResult.delivered_at}</span>
                                  </div>
                                )}
                                {reportResult?.metrics_included && (
                                  <div className="flex justify-between">
                                    <span className="text-muted-foreground">Metrics</span>
                                    <span className="font-medium">{reportResult.metrics_included}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </ScrollArea>
                      ) : (
                        /* Live Preview (no report generated yet) */
                        <div className="space-y-4">
                          <div>
                            <h3 className="text-lg font-semibold tracking-tight">
                              {reportTitle || 'Performance Report'}
                            </h3>
                            <p className="text-xs text-muted-foreground mt-1">
                              {startDate && endDate ? `${startDate} to ${endDate}` : 'Select a date range'}
                            </p>
                          </div>
                          <Separator />
                          <div className="space-y-2">
                            <h4 className="text-sm font-semibold">Metrics Included</h4>
                            <div className="flex flex-wrap gap-2">
                              {selectedMetrics.length > 0 ? selectedMetrics.map(m => (
                                <Badge key={m} variant="secondary" className="text-[10px] capitalize">{m}</Badge>
                              )) : (
                                <span className="text-xs text-muted-foreground italic">No metrics selected</span>
                              )}
                            </div>
                          </div>
                          <div className="space-y-2">
                            <h4 className="text-sm font-semibold">Delivery</h4>
                            <div className="text-xs text-muted-foreground space-y-1">
                              <p>Channel: <span className="text-foreground capitalize">{deliveryChannel}</span></p>
                              <p>Destination: <span className="text-foreground">{channelName || '--'}</span></p>
                              <p>Recipients: <span className="text-foreground">{recipients || '--'}</span></p>
                            </div>
                          </div>
                          <div className="p-4 border border-dashed border-border rounded-[0.875rem] text-center">
                            <p className="text-xs text-muted-foreground">Report content will appear here after generation</p>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* Delivery History */}
                <Card className="glass-card">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-semibold tracking-tight">Delivery History</CardTitle>
                    <CardDescription className="text-xs">Past report deliveries this session</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {deliveryHistory.length > 0 ? (
                      <div className="space-y-2">
                        {/* Header row */}
                        <div className="grid grid-cols-5 gap-4 px-3 py-2 text-xs font-semibold text-muted-foreground">
                          <span>Title</span>
                          <span>Date</span>
                          <span>Channel</span>
                          <span>Destination</span>
                          <span>Status</span>
                        </div>
                        <Separator />
                        {deliveryHistory.map((item, i) => (
                          <div key={i} className="grid grid-cols-5 gap-4 px-3 py-2.5 text-xs rounded-[0.875rem] hover:bg-muted/50 transition-colors">
                            <span className="font-medium truncate">{item.title}</span>
                            <span className="text-muted-foreground">{item.date}</span>
                            <span className="capitalize">{item.delivery_channel}</span>
                            <span className="text-muted-foreground">{item.channel}</span>
                            <Badge variant="secondary" className="text-[10px] w-fit">{item.status}</Badge>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-8">
                        <HiOutlineDocumentReport className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">No reports generated yet</p>
                        <p className="text-xs text-muted-foreground mt-1">Configure and generate your first report above</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ============================
                Settings Screen
            ============================ */}
            {activeScreen === 'settings' && (
              <div className="space-y-6 max-w-3xl">
                {/* Integrations */}
                <Card className="glass-card">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-semibold tracking-tight">Integrations</CardTitle>
                    <CardDescription className="text-xs">Connected data sources (OAuth pre-configured)</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {integrations.map((integration, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-4 p-4 rounded-[0.875rem] bg-muted/50 border border-border"
                      >
                        <div className="flex items-center justify-center h-10 w-10 rounded-[0.875rem] bg-primary/10 text-primary flex-shrink-0">
                          {integration.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold tracking-tight">{integration.name}</span>
                            <Badge className="bg-green-100 text-green-700 border-0 text-[10px]">Connected</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">{integration.description}</p>
                        </div>
                        <div className="text-xs text-muted-foreground flex items-center gap-1 flex-shrink-0">
                          <HiOutlineClock className="h-3 w-3" />
                          {lastSynced ? `Synced ${lastSynced}` : 'Not synced yet'}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                {/* Notification Preferences */}
                <Card className="glass-card">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-semibold tracking-tight">Notification Preferences</CardTitle>
                    <CardDescription className="text-xs">Configure default delivery settings</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {/* Auto Digest Toggle */}
                    <div className="flex items-center justify-between p-4 rounded-[0.875rem] bg-muted/50 border border-border">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center justify-center h-9 w-9 rounded-[0.875rem] bg-primary/10 text-primary">
                          <HiOutlineBell className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold tracking-tight">Auto-send Daily Digest</p>
                          <p className="text-xs text-muted-foreground">Automatically send a metrics summary each day</p>
                        </div>
                      </div>
                      <Switch
                        checked={autoDigest}
                        onCheckedChange={setAutoDigest}
                      />
                    </div>

                    {/* Default Delivery Channel */}
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">Default Delivery Channel</Label>
                      <Select value={defaultChannel} onValueChange={setDefaultChannel}>
                        <SelectTrigger className="rounded-[0.875rem]">
                          <SelectValue placeholder="Select default channel" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="slack">Slack</SelectItem>
                          <SelectItem value="teams">Microsoft Teams</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Default Recipients */}
                    <div className="space-y-2">
                      <Label htmlFor="default-recipients" className="text-xs font-medium">Default Recipients</Label>
                      <Input
                        id="default-recipients"
                        placeholder="e.g., team@company.com"
                        value={defaultRecipients}
                        onChange={(e) => setDefaultRecipients(e.target.value)}
                        className="rounded-[0.875rem]"
                      />
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ============================
                Agent Info Footer
            ============================ */}
            <Card className="glass-card mt-8">
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <HiOutlineInformationCircle className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-muted-foreground">Powered by AI Agents</span>
                  </div>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
                    {agents.map(agent => (
                      <div key={agent.id} className="flex items-center gap-2">
                        <div className={`h-2 w-2 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-green-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
                        <span className="text-[11px] text-muted-foreground">
                          <span className="font-medium text-foreground">{agent.name}</span>
                          <span className="hidden sm:inline"> -- {agent.purpose}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </ErrorBoundary>
  )
}
