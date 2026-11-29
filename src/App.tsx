import { Shell } from './components/Shell'
import { useRoute } from './router'
import { StoreProvider } from './store'
import { AutomationsScreen } from './screens/AutomationsScreen'
import { ChatScreen } from './screens/ChatScreen'
import { DefinitionsScreen } from './screens/DefinitionsScreen'
import { FilesScreen } from './screens/FilesScreen'
import { GuideScreen } from './screens/GuideScreen'
import { HomeScreen } from './screens/HomeScreen'
import { InboxScreen } from './screens/InboxScreen'
import { KnowledgeScreen } from './screens/KnowledgeScreen'

export function App() {
  return (
    <StoreProvider>
      <AppFrame />
    </StoreProvider>
  )
}

function AppFrame() {
  const route = useRoute()
  return (
    <Shell route={route}>
      {route.name === 'home' ? <HomeScreen /> : null}
      {route.name === 'assistant' ? <ChatScreen /> : null}
      {route.name === 'inbox' ? <InboxScreen /> : null}
      {route.name === 'outputs' ? <FilesScreen /> : null}
      {route.name === 'definitions' ? <DefinitionsScreen /> : null}
      {route.name === 'knowledge' ? <KnowledgeScreen /> : null}
      {route.name === 'automations' ? <AutomationsScreen /> : null}
      {route.name === 'guide' ? <GuideScreen /> : null}
    </Shell>
  )
}
