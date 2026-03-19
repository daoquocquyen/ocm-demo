import { Label } from '@patternfly/react-core'
import { CheckCircleIcon, ExclamationTriangleIcon, InProgressIcon, InfoCircleIcon } from '@patternfly/react-icons'

interface StatusBadgeProps {
  status:
    | 'healthy'
    | 'degraded'
    | 'unknown'
    | 'active'
    | 'inactive'
    | 'compliant'
    | 'noncompliant'
    | 'pending'
  children?: string
}

export function StatusBadge({ status, children }: StatusBadgeProps) {
  const config = {
    healthy: {
      color: 'green' as const,
      icon: <CheckCircleIcon />,
      label: children ?? 'Healthy',
    },
    degraded: {
      color: 'orange' as const,
      icon: <ExclamationTriangleIcon />,
      label: children ?? 'Attention',
    },
    unknown: {
      color: 'grey' as const,
      icon: <InfoCircleIcon />,
      label: children ?? 'Unknown',
    },
    active: {
      color: 'blue' as const,
      icon: <InProgressIcon />,
      label: children ?? 'Active',
    },
    inactive: {
      color: 'grey' as const,
      icon: <InfoCircleIcon />,
      label: children ?? 'Inactive',
    },
    compliant: {
      color: 'green' as const,
      icon: <CheckCircleIcon />,
      label: children ?? 'Compliant',
    },
    noncompliant: {
      color: 'red' as const,
      icon: <ExclamationTriangleIcon />,
      label: children ?? 'NonCompliant',
    },
    pending: {
      color: 'orange' as const,
      icon: <InProgressIcon />,
      label: children ?? 'Pending',
    },
  }[status]

  return (
    <Label color={config.color} icon={config.icon}>
      {config.label}
    </Label>
  )
}
