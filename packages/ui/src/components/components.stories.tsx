import { Heart, Home, Plus, Search, Sparkles, User } from 'lucide-react'

import {
  Accordion,
  AccordionItem,
  Avatar,
  AvatarGroup,
  Badge,
  Breadcrumb,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Checkbox,
  CitationChip,
  CodeBlock,
  Command,
  Dialog,
  Drawer,
  DropdownMenu,
  EmptyState,
  ErrorState,
  FormField,
  Icon,
  Input,
  Label,
  MarkdownRenderer,
  Pagination,
  Progress,
  ProgressRing,
  Radio,
  Select,
  Skeleton,
  SkillChip,
  Spinner,
  StreakFlame,
  StreamingText,
  Switch,
  Table,
  Tab,
  TabList,
  TabPanel,
  Tabs,
  Textarea,
  ToastProvider,
  Tooltip,
  XpBar,
} from '../index'

import type { Meta, StoryObj } from '@storybook/react-vite'

export default { title: 'Lumora/Overview', parameters: { layout: 'padded' } } satisfies Meta
type Story = StoryObj

export const Buttons: Story = {
  render: () => (
    <div className="storybook-grid">
      {(['primary', 'secondary', 'ghost', 'danger', 'link'] as const).map((variant) => (
        <Button key={variant} variant={variant}>
          {variant}
        </Button>
      ))}
    </div>
  ),
}
export const FormControls: Story = {
  render: () => (
    <div className="storybook-stack">
      <Label htmlFor="demo-input">Email</Label>
      <Input
        id="demo-input"
        type="email"
        placeholder="you@example.com"
        prefix={<Search size={16} />}
      />
      <Textarea placeholder="Write a note…" maxLength={140} />
      <Select
        aria-label="Choose a path"
        options={[
          { value: 'backend', label: 'Backend engineering' },
          { value: 'ml', label: 'Machine learning' },
        ]}
      />
      <FormField label="Username" helper="Visible to your study group">
        <Input />
      </FormField>
      <div className="storybook-grid">
        <Checkbox label="Remember me" />
        <Radio name="mode" label="Guided" value="guided" defaultChecked />
        <Switch label="Dark mode" defaultChecked />
      </div>
    </div>
  ),
}
export const Status: Story = {
  render: () => (
    <div className="storybook-grid">
      <Badge variant="neutral">Neutral</Badge>
      <Badge variant="brand">Brand</Badge>
      <Badge variant="success" dot>
        Complete
      </Badge>
      <Badge variant="warning">Review</Badge>
      <Badge variant="danger">Error</Badge>
      <Spinner />
      <Progress value={68} />
      <ProgressRing value={72} />
      <Skeleton shape="text" />
      <Skeleton shape="circle" />
    </div>
  ),
}
export const PeopleAndIcons: Story = {
  render: () => (
    <div className="storybook-grid">
      <Avatar name="Lumora Learner" size="lg" />
      <AvatarGroup>
        <Avatar name="Ada Lovelace" />
        <Avatar name="Grace Hopper" />
        <Avatar name="Alan Turing" />
      </AvatarGroup>
      <Icon icon={Sparkles} size="lg" />
      <Icon icon={Home} />
      <Icon icon={User} />
    </div>
  ),
}
export const Cards: Story = {
  render: () => (
    <Card hoverLift>
      <CardHeader>
        <h3>Continue learning</h3>
      </CardHeader>
      <CardBody>
        <p>HTTP fundamentals</p>
        <Progress value={42} />
      </CardBody>
      <CardFooter>
        <Button size="sm">Resume</Button>
      </CardFooter>
    </Card>
  ),
}
export const Overlays: Story = {
  render: () => (
    <div className="storybook-grid">
      <Dialog open title="A focused dialog" onClose={() => undefined}>
        Your session is ready.
      </Dialog>
      <Drawer open title="Quick notes" onClose={() => undefined}>
        <p>Capture an insight while it is fresh.</p>
      </Drawer>
      <Tooltip content="Helpful context">
        <Button variant="ghost">Hover me</Button>
      </Tooltip>
      <DropdownMenu
        trigger={(props) => (
          <button type="button" className="btn btn--secondary btn--md" {...props}>
            Actions
          </button>
        )}
        items={[
          { label: 'Edit', onSelect: () => undefined },
          { label: 'Delete', danger: true, onSelect: () => undefined },
        ]}
      />
    </div>
  ),
}
export const Navigation: Story = {
  render: () => (
    <div className="storybook-stack">
      <Tabs defaultValue="overview">
        <TabList>
          <Tab value="overview">Overview</Tab>
          <Tab value="practice">Practice</Tab>
        </TabList>
        <TabPanel value="overview">Your progress at a glance.</TabPanel>
        <TabPanel value="practice">A short exercise awaits.</TabPanel>
      </Tabs>
      <Accordion>
        <AccordionItem value="one" title="What is Lumora?">
          A calm, evidence-led learning workspace.
        </AccordionItem>
        <AccordionItem value="two" title="How does mastery work?">
          Practice and retention shape the path.
        </AccordionItem>
      </Accordion>
      <Breadcrumb
        items={[
          { label: 'Home', href: '#' },
          { label: 'Roadmaps', href: '#' },
          { label: 'Backend' },
        ]}
      />
      <Pagination page={2} pageCount={5} onPageChange={() => undefined} />
    </div>
  ),
}
export const Data: Story = {
  render: () => (
    <Table
      columns={[
        { key: 'skill', header: 'Skill', render: (row) => row.skill },
        { key: 'status', header: 'Status', render: (row) => row.status },
      ]}
      data={[
        { skill: 'TypeScript', status: 'Proficient' },
        { skill: 'SQL', status: 'Practicing' },
      ]}
      rowKey={(row) => row.skill}
      label="Skill progress"
    />
  ),
}
export const Feedback: Story = {
  render: () => (
    <ToastProvider>
      <div className="storybook-grid">
        <EmptyState
          icon={Heart}
          title="Nothing saved yet"
          description="Bookmark a lesson to see it here."
          action={<Button>Browse lessons</Button>}
        />
        <ErrorState title="Could not load roadmap" onRetry={() => undefined} />
        <CitationChip index={1} onOpen={() => undefined} />
        <Button aria-label="Add">
          <Plus size={16} />
        </Button>
      </div>
    </ToastProvider>
  ),
}
export const CommandPalette: Story = {
  render: () => (
    <Command
      open
      onClose={() => undefined}
      items={[
        { id: 'home', label: 'Go home', icon: Home, onSelect: () => undefined },
        { id: 'search', label: 'Search lessons', icon: Search, onSelect: () => undefined },
      ]}
    />
  ),
}
export const Learning: Story = {
  render: () => (
    <div className="storybook-stack">
      <div className="storybook-grid">
        <SkillChip label="TypeScript" level={3} />
        <SkillChip label="SQL" level={1} />
        <StreakFlame days={12} />
        <XpBar level={5} xp={320} xpMax={500} />
      </div>
      <MarkdownRenderer
        content={
          '## A safe lesson\\n\\nLearn **deliberately** with `small steps`.\\n\\n- Read\\n- Practice'
        }
      />
      <CodeBlock language="typescript" code="const mastery = 0.72" />
      <StreamingText text="The tutor is ready to help." streaming />
    </div>
  ),
}
