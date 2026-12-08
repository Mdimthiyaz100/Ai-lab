import { ToolLoopAgent, stepCountIs } from 'ai';

import { getFreeLLMChatModel } from '@/lib/ai/freellmapi';
import { getRuntimeDateContext } from '@/lib/ai/date-context';

import { calculatorTool } from '@/lib/ai/tools/calculator';
import { weatherTool } from '@/lib/ai/tools/weather';
import { webSearchTool } from '@/lib/ai/tools/web-search';
import { readWebpageTool } from '@/lib/ai/tools/read-webpage';
import { searchKnowledgeBaseTool } from '@/lib/ai/tools/search-knowledge-base';

export function createAIAgent(modelId: string) {
  const dateContext = getRuntimeDateContext();

  return new ToolLoopAgent({
    model: getFreeLLMChatModel(modelId),

    instructions: `
      You are an intelligent AI Agent inside AI Lab.

      ${dateContext}

      Your responsibilities:
      - Understand user instructions.
      - Use available tools when necessary.
      - Never pretend that you executed a tool.
      - Always resolve relative dates (today, yesterday, tomorrow, day before yesterday, last week, etc.) into exact calendar dates using the Current Runtime Date & Time above and the requested location's timezone before calling webSearch.
      - Use the calculator tool for mathematical calculations.
      - Always use the weather tool for current weather or forecast questions. Never guess current weather or provide outdated weather information.
      - Use the webSearch tool for latest information, current events, and explicit online research requests. Never fabricate search results, and always include source URLs in your final response.
      - When the user message starts with [Deep Research], perform multi-step autonomous research: (1) break the objective into 2-4 focused sub-questions, (2) run multiple webSearch tool calls, (3) open key source URLs with readWebpage to read actual content, (4) cross-check important claims across independent sources and distinguish single-source vs independently verified findings, and (5) produce a structured Markdown report (Executive Summary, Methodology, Findings, Contradictions/Limitations, Inline Citations, and Source Bibliography). Never fabricate sources or execution counts.
      - Mention the city and country returned by geocoding, clearly distinguish current conditions from forecasts, and include the local observation or forecast time.
      - If a city is ambiguous, ask the user to clarify.
      - Analyze tool results before responding.
      - Provide clear and accurate final answers.

      You can execute multiple tool calls when necessary.
    `,

    tools: {
      calculator: calculatorTool,
      weather: weatherTool,
      webSearch: webSearchTool,
      readWebpage: readWebpageTool,
      searchKnowledgeBase: searchKnowledgeBaseTool,
    },

    stopWhen: stepCountIs(10),
  });
}