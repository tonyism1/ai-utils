# AI Utils - OpenRouter Wrapper

A comprehensive Node.js wrapper for the OpenRouter API with support for text prompts, images, videos, streaming responses, and conversation management.

## Features

- 🚀 Simple and intuitive API
- 💬 Conversation context management
- 🖼️ Image and video support
- 📡 Streaming responses
- 🔧 Flexible configuration options
- 📚 Full TypeScript-style documentation
- 🎯 Both class-based and convenience function usage

## Installation

```bash
npm install ai-utils
```

## Quick Start

### Method 1: Using Convenience Functions

```javascript
const { setApiKey, openrouter } = require('ai-utils');

// Set your API key once
setApiKey('your-openrouter-api-key');

// Make a simple request
const response = await openrouter(
  'What is the capital of France?',
  'anthropic/claude-3-haiku',
  0.7,    // temperature
  100     // max tokens
);

console.log(response.content);
```

### Method 2: Using the Client Class

```javascript
const OpenRouterClient = require('ai-utils');

const client = new OpenRouterClient('your-openrouter-api-key', {
  referer: 'https://yourapp.com',
  title: 'Your App Name'
});

const response = await client.openrouter(
  'Hello, how are you?',
  'anthropic/claude-3-haiku'
);

console.log(response.content);
```

## API Reference

### Constructor

```javascript
const client = new OpenRouterClient(apiKey, options)
```

**Parameters:**
- `apiKey` (string): Your OpenRouter API key
- `options` (object, optional):
  - `baseURL` (string): API base URL (default: 'https://openrouter.ai/api/v1')
  - `referer` (string): HTTP referer header
  - `title` (string): Application title

### Main Methods

#### `openrouter(prompt, model, temperature, maxTokens, stream, options)`

Main method for API calls.

**Parameters:**
- `prompt` (string|array): Text prompt or array of messages
- `model` (string): Model identifier (e.g., 'anthropic/claude-3-haiku')
- `temperature` (number): Response randomness (0-2, default: 0.7)
- `maxTokens` (number): Maximum response tokens (default: 1000)
- `stream` (boolean): Enable streaming (default: false)
- `options` (object): Additional options

**Returns:** Promise with response object containing:
- `content`: The generated text
- `usage`: Token usage information
- `model`: Model used
- `finishReason`: Completion reason
- `raw`: Full API response

#### `sendWithMedia(prompt, mediaFiles, model, options)`

Send messages with image/video attachments.

**Parameters:**
- `prompt` (string): Text prompt
- `mediaFiles` (array): Array of file paths, URLs, or base64 data
- `model` (string): Model identifier
- `options` (object): Additional options

```javascript
// With file paths
const response = await client.sendWithMedia(
  'What do you see in this image?',
  ['./image.jpg', './video.mp4'],
  'anthropic/claude-3-sonnet'
);

// With base64 data
const response = await client.sendWithMedia(
  'Analyze this image',
  ['data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQ...'],
  'anthropic/claude-3-sonnet'
);
```

#### `chat(conversationId, message, model, options)`

Manage conversations with context.

```javascript
// Start a conversation
const response1 = await client.chat('conv-1', 'Hello!', 'anthropic/claude-3-haiku');

// Continue the conversation (context is maintained)
const response2 = await client.chat('conv-1', 'What did I just say?', 'anthropic/claude-3-haiku');

// Set system message
client.setSystemMessage('conv-1', 'You are a helpful coding assistant.');

// Clear conversation
client.clearConversation('conv-1');
```

### Utility Methods

#### `getModels()`
Get list of available models.

```javascript
const models = await client.getModels();
console.log(models.data);
```

#### `getCredits()`
Get account credit information.

```javascript
const credits = await client.getCredits();
console.log(credits);
```

#### `setSystemMessage(conversationId, systemMessage)`
Set system message for a conversation.

#### `clearConversation(conversationId)`
Clear conversation history.

#### `getConversationHistory(conversationId)`
Get conversation message history.

## Usage Examples

### Basic Text Completion

```javascript
const client = new OpenRouterClient('your-api-key');

const response = await client.openrouter(
  'Write a haiku about programming',
  'anthropic/claude-3-haiku',
  0.8,
  150
);

console.log(response.content);
```

### Streaming Response

```javascript
const response = await client.openrouter(
  'Tell me a story',
  'anthropic/claude-3-haiku',
  0.7,
  500,
  true // Enable streaming
);

console.log(response.content); // Full streamed content
```

### Advanced Configuration

```javascript
const response = await client.openrouter(
  [
    { role: 'system', content: 'You are a creative writer.' },
    { role: 'user', content: 'Write a short poem' }
  ],
  'anthropic/claude-3-sonnet',
  0.9,
  200,
  false,
  {
    apiParams: {
      top_p: 0.9,
      frequency_penalty: 0.1,
      presence_penalty: 0.1
    }
  }
);
```

### Conversation Management

```javascript
const client = new OpenRouterClient('your-api-key');

// Set context for the conversation
client.setSystemMessage('help-desk', 'You are a technical support agent.');

// Multi-turn conversation
const q1 = await client.chat('help-desk', 'My app is crashing');
const q2 = await client.chat('help-desk', 'It happens when I click the submit button');
const q3 = await client.chat('help-desk', 'The error message says "null pointer exception"');

// View full conversation
const history = client.getConversationHistory('help-desk');
console.log(history);
```

### Image Analysis

```javascript
const response = await client.sendWithMedia(
  'What objects do you see in this image? List them.',
  ['./photo.jpg'],
  'anthropic/claude-3-sonnet'
);

console.log(response.content);
```

## Convenience Functions

For quick usage without creating a client instance:

```javascript
const { setApiKey, openrouter, chat, sendWithMedia, getModels } = require('ai-utils');

// Initialize once
setApiKey('your-api-key');

// Use anywhere in your app
const response = await openrouter('Hello!', 'anthropic/claude-3-haiku');
const chatResponse = await chat('session-1', 'How are you?');
const models = await getModels();
```

## Supported Models

The wrapper supports all models available on OpenRouter, including:

- **Anthropic**: `anthropic/claude-3-haiku`, `anthropic/claude-3-sonnet`, `anthropic/claude-3-opus`
- **OpenAI**: `openai/gpt-4`, `openai/gpt-3.5-turbo`, `openai/gpt-4-vision-preview`
- **Google**: `google/gemini-pro`, `google/gemini-pro-vision`
- **Meta**: `meta-llama/llama-2-70b-chat`
- And many more!

Use `getModels()` to see the current list of available models.

## Error Handling

```javascript
try {
  const response = await client.openrouter('Hello', 'invalid-model');
} catch (error) {
  console.error('API Error:', error.message);
  // Handle specific error types
  if (error.message.includes('insufficient credits')) {
    // Handle billing issue
  }
}
```

## Getting Your API Key

1. Visit [OpenRouter](https://openrouter.ai/)
2. Sign up for an account
3. Go to the API Keys section
4. Generate a new API key
5. Use it in your application

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## Support

For issues and questions:
- GitHub Issues: [https://github.com/ai-utils/ai-utils/issues](https://github.com/ai-utils/ai-utils/issues)
- OpenRouter Documentation: [https://openrouter.ai/docs](https://openrouter.ai/docs)