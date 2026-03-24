const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const extractRestaurantTool = {
  name: 'extract_restaurant_visits',
  description: 'Extract all restaurant or food stall visits mentioned in a food vlogger video based on its title and description.',
  input_schema: {
    type: 'object',
    properties: {
      visits: {
        type: 'array',
        description: 'List of restaurant visits identified in the video. Empty array if none found.',
        items: {
          type: 'object',
          properties: {
            restaurant_name: {
              type: 'string',
              description: 'Name of the restaurant or food stall, preferably in original language (Chinese if applicable)',
            },
            address: {
              type: 'string',
              description: 'Street address if explicitly mentioned, otherwise empty string',
            },
            city: {
              type: 'string',
              description: 'City or district where the restaurant is located. Infer from context if not stated explicitly.',
            },
            country: {
              type: 'string',
              description: 'Country. Default to China if not stated otherwise.',
            },
            cuisine_type: {
              type: 'string',
              description: 'Type of cuisine, e.g. 川菜, 粤菜, 日料, 火锅, 烧烤, ramen, street food',
            },
            notes: {
              type: 'string',
              description: 'Notable details: price range, specialty dishes, wait time, vlogger rating, etc.',
            },
          },
          required: ['restaurant_name', 'city', 'country', 'cuisine_type'],
        },
      },
    },
    required: ['visits'],
  },
};

/**
 * Extract restaurant visits from a video's title and description.
 * Returns an array of visit objects (may be empty).
 */
async function extractRestaurantsFromVideo(title, description) {
  const content = [
    `Title: ${title}`,
    description && description.trim().length > 0 ? `Description: ${description}` : null,
  ]
    .filter(Boolean)
    .join('\n');

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    tools: [extractRestaurantTool],
    tool_choice: { type: 'any' },
    system:
      'You are a restaurant extraction assistant for a food vlogger map tool. ' +
      'Analyze food vlog video metadata (title and description, usually in Chinese) and identify every restaurant or food stall visited. ' +
      'Preserve Chinese characters in all output fields. ' +
      'Only extract places the vlogger actually visited — not mentions in passing or recommendations without a visit.',
    messages: [
      {
        role: 'user',
        content:
          `Analyze the following Bilibili food vlog video metadata and extract every restaurant or food stall visited.\n\n` +
          content +
          `\n\nIf no restaurant visit can be confidently identified, return an empty visits array.`,
      },
    ],
  });

  const toolUseBlock = response.content.find(b => b.type === 'tool_use');
  if (!toolUseBlock) return [];

  return toolUseBlock.input.visits ?? [];
}

module.exports = { extractRestaurantsFromVideo };
