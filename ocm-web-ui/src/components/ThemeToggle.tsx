import { Button, Flex, FlexItem } from '@patternfly/react-core'
import { MoonIcon, SunIcon } from '@patternfly/react-icons'

import { useTheme } from '../hooks/useTheme'

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()

  return (
    <Flex
      className="theme-toggle"
      alignItems={{ default: 'alignItemsCenter' }}
      gap={{ default: 'gapSm' }}
    >
      <FlexItem>
        <Button
          variant={theme === 'light' ? 'primary' : 'secondary'}
          size="sm"
          icon={<SunIcon />}
          onClick={() => setTheme('light')}
        >
          Light
        </Button>
      </FlexItem>
      <FlexItem>
        <Button
          variant={theme === 'dark' ? 'primary' : 'secondary'}
          size="sm"
          icon={<MoonIcon />}
          onClick={() => setTheme('dark')}
          isInline
        >
          Dark
        </Button>
      </FlexItem>
    </Flex>
  )
}
