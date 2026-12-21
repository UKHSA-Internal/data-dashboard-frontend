import { Topics } from '@/api/models'
import { getGeographies } from '@/api/requests/geographies/getGeographies'
import { logger } from '@/lib/logger'

import { AreaSelectorForm } from './AreaSelectorForm'

interface AreaSelectorProps {
  areaType: string | undefined
  selectedTopics: Topics[]
  isPublic?: boolean
  selectedThemes?: Array<string>
  selectedSubThemes?: Array<string>
}

export async function AreaSelector({
  areaType,
  selectedTopics,
  isPublic,
  selectedThemes,
  selectedSubThemes,
}: AreaSelectorProps) {
  const geographiesResponse = await getGeographies(
    { topic: selectedTopics[0] },
    isPublic,
    selectedThemes?.[0],
    selectedSubThemes?.[0]
  )
  // Don't show the area selector if we fail to get the geography types
  if (!geographiesResponse.success) {
    logger.error('Could not load area selector %s', geographiesResponse.error)
    return <>No geography areas available</>
    // hide the area selector if we fail to get the geographies, as we don't want to show an empty selector
  } else if (geographiesResponse.data.length === 0) {
    return <>No geography areas available</>
  }

  const areaTypeOptions = geographiesResponse.data.map((geography) => geography.geography_type)
  const areaNameOptions = []

  if (areaType) {
    const selectedGeography = geographiesResponse.data.find((geography) => geography.geography_type === areaType)

    if (selectedGeography) {
      areaNameOptions.push(...selectedGeography.geographies.map((area) => area.name))
    }
  }

  return <AreaSelectorForm areaType={areaType} areaTypeOptions={areaTypeOptions} areaNameOptions={areaNameOptions} />
}
