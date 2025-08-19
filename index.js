const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');
const mimeTypes = require('mime-types');

class OpenRouterClient {
  constructor(apiKey, options = {}) {
    this.apiKey = apiKey;
    this.baseURL = options.baseURL || 'https://openrouter.ai/api/v1';
    this.defaultHeaders = {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': options.referer || 'https://github.com/ai-utils/openrouter-wrapper',
      'X-Title': options.title || 'OpenRouter Wrapper'
    };
    this.conversations = new Map(); // Store conversation contexts
  }

  /**
   * Main function to interact with OpenRouter API
   * @param {string|Array} prompt - Text prompt or array of messages
   * @param {string} model - Model to use (e.g., 'anthropic/claude-3-haiku')
   * @param {number} temperature - Temperature for response randomness (0-2)
   * @param {number} maxTokens - Maximum tokens in response
   * @param {boolean} stream - Whether to stream the response
   * @param {Object} options - Additional options
   * @returns {Promise} API response
   */
  async openrouter(prompt, model = 'anthropic/claude-3-haiku', temperature = 0.7, maxTokens = 1000, stream = false, options = {}) {
    try {
      const messages = this._formatMessages(prompt, options);
      
      const requestData = {
        model,
        messages,
        temperature,
        max_tokens: maxTokens,
        stream,
        ...options.apiParams
      };

      // Handle conversation context
      if (options.conversationId) {
        const conversation = this.conversations.get(options.conversationId) || [];
        requestData.messages = [...conversation, ...messages];
        
        // Update conversation history
        this.conversations.set(options.conversationId, requestData.messages);
      }

      const response = await axios.post(`${this.baseURL}/chat/completions`, requestData, {
        headers: this.defaultHeaders,
        responseType: stream ? 'stream' : 'json'
      });

      if (stream) {
        return this._handleStreamResponse(response);
      } else {
        return this._handleRegularResponse(response);
      }
    } catch (error) {
      throw new Error(`OpenRouter API Error: ${error.response?.data?.error?.message || error.message}`);
    }
  }

  /**
   * Send a message with media attachments (images/videos)
   * @param {string} prompt - Text prompt
   * @param {Array} mediaFiles - Array of file paths or base64 data
   * @param {string} model - Model to use
   * @param {Object} options - Additional options
   * @returns {Promise} API response
   */
  async sendWithMedia(prompt, mediaFiles = [], model = 'anthropic/claude-3-haiku', options = {}) {
    const messages = [{
      role: 'user',
      content: [
        { type: 'text', text: prompt }
      ]
    }];

    // Process media files
    for (const mediaFile of mediaFiles) {
      const mediaContent = await this._processMediaFile(mediaFile);
      messages[0].content.push(mediaContent);
    }

    return this.openrouter(messages, model, options.temperature, options.maxTokens, options.stream, options);
  }

  /**
   * Start or continue a conversation
   * @param {string} conversationId - Unique conversation identifier
   * @param {string} message - Message to send
   * @param {string} model - Model to use
   * @param {Object} options - Additional options
   * @returns {Promise} API response
   */
  async chat(conversationId, message, model = 'anthropic/claude-3-haiku', options = {}) {
    return this.openrouter(message, model, options.temperature, options.maxTokens, options.stream, {
      ...options,
      conversationId
    });
  }

  /**
   * Clear conversation history
   * @param {string} conversationId - Conversation to clear
   */
  clearConversation(conversationId) {
    this.conversations.delete(conversationId);
  }

  /**
   * Get conversation history
   * @param {string} conversationId - Conversation ID
   * @returns {Array} Message history
   */
  getConversationHistory(conversationId) {
    return this.conversations.get(conversationId) || [];
  }

  /**
   * Set system message for a conversation
   * @param {string} conversationId - Conversation ID
   * @param {string} systemMessage - System message content
   */
  setSystemMessage(conversationId, systemMessage) {
    const conversation = this.conversations.get(conversationId) || [];
    const systemMsg = { role: 'system', content: systemMessage };
    
    // Remove existing system message if any
    const filtered = conversation.filter(msg => msg.role !== 'system');
    
    // Add new system message at the beginning
    this.conversations.set(conversationId, [systemMsg, ...filtered]);
  }

  /**
   * Get available models
   * @returns {Promise} List of available models
   */
  async getModels() {
    try {
      const response = await axios.get(`${this.baseURL}/models`, {
        headers: this.defaultHeaders
      });
      return response.data;
    } catch (error) {
      throw new Error(`Failed to fetch models: ${error.message}`);
    }
  }

  /**
   * Get account credits/usage
   * @returns {Promise} Account information
   */
  async getCredits() {
    try {
      const response = await axios.get(`${this.baseURL}/auth/key`, {
        headers: this.defaultHeaders
      });
      return response.data;
    } catch (error) {
      throw new Error(`Failed to fetch credits: ${error.message}`);
    }
  }

  // Private helper methods
  _formatMessages(prompt, options = {}) {
    if (Array.isArray(prompt)) {
      return prompt;
    }

    const messages = [];
    
    // Add system message if provided
    if (options.systemMessage) {
      messages.push({ role: 'system', content: options.systemMessage });
    }

    // Add user message
    messages.push({ role: 'user', content: prompt });

    return messages;
  }

  async _processMediaFile(mediaFile) {
    if (typeof mediaFile === 'string' && mediaFile.startsWith('data:')) {
      // Handle base64 data URLs
      const [header, data] = mediaFile.split(',');
      const mimeType = header.match(/data:([^;]+)/)[1];
      
      return {
        type: 'image',
        image_url: {
          url: mediaFile
        }
      };
    } else if (typeof mediaFile === 'string' && fs.existsSync(mediaFile)) {
      // Handle file paths
      const fileData = fs.readFileSync(mediaFile);
      const mimeType = mimeTypes.lookup(mediaFile) || 'application/octet-stream';
      const base64Data = fileData.toString('base64');
      
      return {
        type: mimeType.startsWith('video/') ? 'video' : 'image',
        image_url: {
          url: `data:${mimeType};base64,${base64Data}`
        }
      };
    } else if (typeof mediaFile === 'object' && mediaFile.url) {
      // Handle URL objects
      return {
        type: mediaFile.type || 'image',
        image_url: {
          url: mediaFile.url
        }
      };
    }

    throw new Error('Invalid media file format');
  }

  _handleRegularResponse(response) {
    const data = response.data;
    return {
      content: data.choices[0]?.message?.content || '',
      usage: data.usage,
      model: data.model,
      finishReason: data.choices[0]?.finish_reason,
      raw: data
    };
  }

  _handleStreamResponse(response) {
    return new Promise((resolve, reject) => {
      let content = '';
      let usage = null;
      let model = '';

      response.data.on('data', (chunk) => {
        const lines = chunk.toString().split('\n');
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6);
            
            if (data === '[DONE]') {
              resolve({
                content,
                usage,
                model,
                raw: { content, usage, model }
              });
              return;
            }

            try {
              const parsed = JSON.parse(data);
              const delta = parsed.choices?.[0]?.delta;
              
              if (delta?.content) {
                content += delta.content;
              }
              
              if (parsed.usage) {
                usage = parsed.usage;
              }
              
              if (parsed.model) {
                model = parsed.model;
              }
            } catch (e) {
              // Ignore parsing errors for non-JSON lines
            }
          }
        }
      });

      response.data.on('error', reject);
    });
  }
}

// Export both the class and a convenience function
module.exports = OpenRouterClient;

// Convenience function for quick usage
module.exports.openrouter = async function(prompt, model, temperature, maxTokens, stream, options = {}) {
  if (!global.openRouterClient) {
    throw new Error('OpenRouter client not initialized. Please call setApiKey() first or create a new OpenRouterClient instance.');
  }
  
  return global.openRouterClient.openrouter(prompt, model, temperature, maxTokens, stream, options);
};

// Set API key for convenience function
module.exports.setApiKey = function(apiKey, options = {}) {
  global.openRouterClient = new OpenRouterClient(apiKey, options);
};

// Export additional convenience functions
module.exports.chat = function(conversationId, message, model, options) {
  if (!global.openRouterClient) {
    throw new Error('OpenRouter client not initialized. Please call setApiKey() first.');
  }
  return global.openRouterClient.chat(conversationId, message, model, options);
};

module.exports.sendWithMedia = function(prompt, mediaFiles, model, options) {
  if (!global.openRouterClient) {
    throw new Error('OpenRouter client not initialized. Please call setApiKey() first.');
  }
  return global.openRouterClient.sendWithMedia(prompt, mediaFiles, model, options);
};

module.exports.getModels = function() {
  if (!global.openRouterClient) {
    throw new Error('OpenRouter client not initialized. Please call setApiKey() first.');
  }
  return global.openRouterClient.getModels();
};

module.exports.clearConversation = function(conversationId) {
  if (!global.openRouterClient) {
    throw new Error('OpenRouter client not initialized. Please call setApiKey() first.');
  }
  return global.openRouterClient.clearConversation(conversationId);
};