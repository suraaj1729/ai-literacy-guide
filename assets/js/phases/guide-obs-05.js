/* ==========================================================================
   Observability · Chapter 5 · Observing LLM Applications — demos
   LLM Trace Explorer: six real traces of a Spring AI 2.1.1 support assistant
   (Spring Boot 4.2.1, OpenTelemetry SDK 1.68.0, in-memory span exporter) that
   called a scripted stand-in for the Claude Messages API on localhost. The
   stand-in's reply delays were set by the script; token counts are the ones it
   reported. Costs use Claude list prices per million tokens. The "GenAI
   conventions" view maps Spring AI's attributes to the OpenTelemetry GenAI
   semantic conventions v0.1.0 (November 2026).
   Spend & Quality Monitor: a simulation of one day of traffic with stated
   assumptions (traffic shape, tokens per call, cache share, judged pass rates);
   burn rates follow OB1, confidence intervals are Wilson score intervals.
   ========================================================================== */
(function () {
  "use strict";

  var DATA = {"cases":[{"key":"return","label":"return request (2 tool rounds)","trace":"52b5855ce1d600837562e443b83f746f","spans":[{"id":"9f5de34f91c551fd","parent":"","name":"http post /support/{conversation}","kind":"SERVER","s":0,"d":8340689,"st":"UNSET","a":{"exception":"none","http.url":"/support/c-101","method":"POST","outcome":"SUCCESS","status":"200","uri":"/support/{conversation}"},"ev":[]},{"id":"48974142c8cac15c","parent":"9f5de34f91c551fd","name":"spring_ai chat_client","kind":"INTERNAL","s":169399,"d":8133179,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.chat.client.advisors":"[\"MessageChatMemoryAdvisor\", \"Tool Calling Advisor\", \"QuestionAnswerAdvisor\", \"call\"]","spring.ai.chat.client.conversation.id":"c-101","spring.ai.chat.client.stream":"false","spring.ai.chat.client.tool.names":"[\"createReturnLabel\", \"findOrder\"]","spring.ai.kind":"chat_client"},"ev":[]},{"id":"f814d4101b0de578","parent":"48974142c8cac15c","name":"message_chat_memory","kind":"INTERNAL","s":180960,"d":8119996,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"MessageChatMemoryAdvisor","spring.ai.advisor.order":"-2147483448","spring.ai.kind":"advisor"},"ev":[]},{"id":"c0b6ab75de9ef22f","parent":"f814d4101b0de578","name":"tool _calling ","kind":"INTERNAL","s":186793,"d":8109643,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"Tool Calling Advisor","spring.ai.advisor.order":"-2147483348","spring.ai.kind":"advisor"},"ev":[]},{"id":"8cc4168b7b8867ef","parent":"c0b6ab75de9ef22f","name":"question_answer","kind":"INTERNAL","s":189231,"d":3580800,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"QuestionAnswerAdvisor","spring.ai.advisor.order":"0","spring.ai.kind":"advisor"},"ev":[]},{"id":"abea945898b0fa17","parent":"8cc4168b7b8867ef","name":"embedding","kind":"INTERNAL","s":190417,"d":12903,"st":"UNSET","a":{"gen_ai.operation.name":"embedding","gen_ai.request.model":"none","gen_ai.response.model":"none","gen_ai.system":"onnx","gen_ai.usage.input_tokens":"0","gen_ai.usage.total_tokens":"0"},"ev":[]},{"id":"731d382213027fdc","parent":"8cc4168b7b8867ef","name":"call","kind":"INTERNAL","s":278755,"d":3486569,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"call","spring.ai.advisor.order":"2147483647","spring.ai.kind":"advisor"},"ev":[]},{"id":"0f812902296a7abd","parent":"731d382213027fdc","name":"chat claude-opus-5-5","kind":"INTERNAL","s":476653,"d":3281771,"st":"UNSET","a":{"gen_ai.operation.name":"chat","gen_ai.request.max_tokens":"1024","gen_ai.request.model":"claude-opus-5-5","gen_ai.response.finish_reasons":"[\"tool_use\"]","gen_ai.response.id":"msg_1","gen_ai.response.model":"claude-opus-5-5","gen_ai.system":"anthropic","gen_ai.usage.cache_creation.input_tokens":"0","gen_ai.usage.cache_read.input_tokens":"0","gen_ai.usage.input_tokens":"1840","gen_ai.usage.output_tokens":"58","gen_ai.usage.total_tokens":"1898","spring.ai.model.request.tool.names":"[\"findOrder\", \"createReturnLabel\"]"},"ev":[]},{"id":"4a48c4078e4fbd9b","parent":"0f812902296a7abd","name":"POST","kind":"CLIENT","s":2024510,"d":1368641,"st":"UNSET","a":{"host":"127.0.0.1","method":"POST","outcome":"SUCCESS","status":"200","target.host":"127.0.0.1","target.port":"6073","target.scheme":"http","uri":"none"},"ev":[]},{"id":"d656a4fbe5edc4fd","parent":"c0b6ab75de9ef22f","name":"execute_tool findOrder","kind":"INTERNAL","s":3804673,"d":87683,"st":"UNSET","a":{"gen_ai.operation.name":"execute_tool","gen_ai.system":"spring_ai","spring.ai.kind":"tool_call","spring.ai.tool.call.id":"toolu_01","spring.ai.tool.definition.description":"Look up an order: status, item, total, delivery date, country","spring.ai.tool.definition.name":"findOrder","spring.ai.tool.definition.schema":"{\r\n  \"$schema\" : \"https://json-schema.org/draft/2020-12/schema\",\r\n  \"type\" : \"object\",\r\n  \"properties\" : {\r\n    \"orderId\" : {\r\n      \"type\" : \"string\"\r\n    }\r\n  },\r\n  \"required\" : [ \"orderId\" ],\r\n  \"additionalProperties\" : false\r\n}","spring.ai.tool.type":"function"},"ev":[]},{"id":"7733d83efa4e6135","parent":"c0b6ab75de9ef22f","name":"question_answer","kind":"INTERNAL","s":3899077,"d":1077288,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"QuestionAnswerAdvisor","spring.ai.advisor.order":"0","spring.ai.kind":"advisor"},"ev":[]},{"id":"491a805ffb3931e1","parent":"7733d83efa4e6135","name":"embedding","kind":"INTERNAL","s":3899617,"d":12673,"st":"UNSET","a":{"gen_ai.operation.name":"embedding","gen_ai.request.model":"none","gen_ai.response.model":"none","gen_ai.system":"onnx","gen_ai.usage.input_tokens":"0","gen_ai.usage.total_tokens":"0"},"ev":[]},{"id":"080bf001344eed26","parent":"7733d83efa4e6135","name":"call","kind":"INTERNAL","s":3915616,"d":1059457,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"call","spring.ai.advisor.order":"2147483647","spring.ai.kind":"advisor"},"ev":[]},{"id":"16133353a1a2bac4","parent":"080bf001344eed26","name":"chat claude-opus-5-5","kind":"INTERNAL","s":3943332,"d":1030988,"st":"UNSET","a":{"gen_ai.operation.name":"chat","gen_ai.request.max_tokens":"1024","gen_ai.request.model":"claude-opus-5-5","gen_ai.response.finish_reasons":"[\"tool_use\"]","gen_ai.response.id":"msg_2","gen_ai.response.model":"claude-opus-5-5","gen_ai.system":"anthropic","gen_ai.usage.cache_creation.input_tokens":"0","gen_ai.usage.cache_read.input_tokens":"0","gen_ai.usage.input_tokens":"2010","gen_ai.usage.output_tokens":"44","gen_ai.usage.total_tokens":"2054","spring.ai.model.request.tool.names":"[\"findOrder\", \"createReturnLabel\"]"},"ev":[]},{"id":"38460ed7fff4cc59","parent":"16133353a1a2bac4","name":"POST","kind":"CLIENT","s":4047477,"d":921371,"st":"UNSET","a":{"host":"127.0.0.1","method":"POST","outcome":"SUCCESS","status":"200","target.host":"127.0.0.1","target.port":"6073","target.scheme":"http","uri":"none"},"ev":[]},{"id":"3320f5db61654981","parent":"c0b6ab75de9ef22f","name":"execute_tool createReturnLabel","kind":"INTERNAL","s":4978069,"d":132435,"st":"UNSET","a":{"gen_ai.operation.name":"execute_tool","gen_ai.system":"spring_ai","spring.ai.kind":"tool_call","spring.ai.tool.call.id":"toolu_02","spring.ai.tool.definition.description":"Create a prepaid return label for an order","spring.ai.tool.definition.name":"createReturnLabel","spring.ai.tool.definition.schema":"{\r\n  \"$schema\" : \"https://json-schema.org/draft/2020-12/schema\",\r\n  \"type\" : \"object\",\r\n  \"properties\" : {\r\n    \"orderId\" : {\r\n      \"type\" : \"string\"\r\n    }\r\n  },\r\n  \"required\" : [ \"orderId\" ],\r\n  \"additionalProperties\" : false\r\n}","spring.ai.tool.type":"function"},"ev":[]},{"id":"e45d71c3cf05c84f","parent":"c0b6ab75de9ef22f","name":"question_answer","kind":"INTERNAL","s":5110946,"d":3183604,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"QuestionAnswerAdvisor","spring.ai.advisor.order":"0","spring.ai.kind":"advisor"},"ev":[]},{"id":"c1d991ee3266b1e9","parent":"e45d71c3cf05c84f","name":"embedding","kind":"INTERNAL","s":5111184,"d":10746,"st":"UNSET","a":{"gen_ai.operation.name":"embedding","gen_ai.request.model":"none","gen_ai.response.model":"none","gen_ai.system":"onnx","gen_ai.usage.input_tokens":"0","gen_ai.usage.total_tokens":"0"},"ev":[]},{"id":"479dfb2b07deb25d","parent":"e45d71c3cf05c84f","name":"call","kind":"INTERNAL","s":5126241,"d":3167382,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"call","spring.ai.advisor.order":"2147483647","spring.ai.kind":"advisor"},"ev":[]},{"id":"dd827af15ecf943c","parent":"479dfb2b07deb25d","name":"chat claude-opus-5-5","kind":"INTERNAL","s":5132258,"d":3160646,"st":"UNSET","a":{"gen_ai.operation.name":"chat","gen_ai.request.max_tokens":"1024","gen_ai.request.model":"claude-opus-5-5","gen_ai.response.finish_reasons":"[\"end_turn\"]","gen_ai.response.id":"msg_3","gen_ai.response.model":"claude-opus-5-5","gen_ai.system":"anthropic","gen_ai.usage.cache_creation.input_tokens":"0","gen_ai.usage.cache_read.input_tokens":"0","gen_ai.usage.input_tokens":"2160","gen_ai.usage.output_tokens":"172","gen_ai.usage.total_tokens":"2332","spring.ai.model.request.tool.names":"[\"findOrder\", \"createReturnLabel\"]"},"ev":[]},{"id":"8a7d586530bb5884","parent":"dd827af15ecf943c","name":"POST","kind":"CLIENT","s":5137094,"d":3116325,"st":"UNSET","a":{"host":"127.0.0.1","method":"POST","outcome":"SUCCESS","status":"200","target.host":"127.0.0.1","target.port":"6073","target.scheme":"http","uri":"none"},"ev":[]}]},{"key":"followup-cached","label":"follow-up (cache hit)","trace":"c269e33ea4c0c34a0e63e56c5eb4b83b","spans":[{"id":"b61e2a76c214407f","parent":"","name":"http post /support/{conversation}","kind":"SERVER","s":0,"d":1655310,"st":"UNSET","a":{"exception":"none","http.url":"/support/c-101","method":"POST","outcome":"SUCCESS","status":"200","uri":"/support/{conversation}"},"ev":[]},{"id":"aa70422171a3f376","parent":"b61e2a76c214407f","name":"spring_ai chat_client","kind":"INTERNAL","s":3397,"d":1649682,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.chat.client.advisors":"[\"MessageChatMemoryAdvisor\", \"Tool Calling Advisor\", \"QuestionAnswerAdvisor\", \"call\"]","spring.ai.chat.client.conversation.id":"c-101","spring.ai.chat.client.stream":"false","spring.ai.chat.client.tool.names":"[\"createReturnLabel\", \"findOrder\"]","spring.ai.kind":"chat_client"},"ev":[]},{"id":"2f5a9c28c89d97ce","parent":"aa70422171a3f376","name":"message_chat_memory","kind":"INTERNAL","s":3761,"d":1648916,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"MessageChatMemoryAdvisor","spring.ai.advisor.order":"-2147483448","spring.ai.kind":"advisor"},"ev":[]},{"id":"a89b2abecab29117","parent":"2f5a9c28c89d97ce","name":"tool _calling ","kind":"INTERNAL","s":4548,"d":1647570,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"Tool Calling Advisor","spring.ai.advisor.order":"-2147483348","spring.ai.kind":"advisor"},"ev":[]},{"id":"cc653cc79146eb60","parent":"a89b2abecab29117","name":"question_answer","kind":"INTERNAL","s":4973,"d":1646438,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"QuestionAnswerAdvisor","spring.ai.advisor.order":"0","spring.ai.kind":"advisor"},"ev":[]},{"id":"6b58f7a8577a7fdb","parent":"cc653cc79146eb60","name":"embedding","kind":"INTERNAL","s":5332,"d":12900,"st":"UNSET","a":{"gen_ai.operation.name":"embedding","gen_ai.request.model":"none","gen_ai.response.model":"none","gen_ai.system":"onnx","gen_ai.usage.input_tokens":"0","gen_ai.usage.total_tokens":"0"},"ev":[]},{"id":"c65127afa1fe0089","parent":"cc653cc79146eb60","name":"call","kind":"INTERNAL","s":21527,"d":1629251,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"call","spring.ai.advisor.order":"2147483647","spring.ai.kind":"advisor"},"ev":[]},{"id":"0c6a48db0249bd41","parent":"c65127afa1fe0089","name":"chat claude-opus-5-5","kind":"INTERNAL","s":24224,"d":1625967,"st":"UNSET","a":{"gen_ai.operation.name":"chat","gen_ai.request.max_tokens":"1024","gen_ai.request.model":"claude-opus-5-5","gen_ai.response.finish_reasons":"[\"end_turn\"]","gen_ai.response.id":"msg_r","gen_ai.response.model":"claude-opus-5-5","gen_ai.system":"anthropic","gen_ai.usage.cache_creation.input_tokens":"0","gen_ai.usage.cache_read.input_tokens":"2300","gen_ai.usage.input_tokens":"2510","gen_ai.usage.output_tokens":"96","gen_ai.usage.total_tokens":"2606","spring.ai.model.request.tool.names":"[\"findOrder\", \"createReturnLabel\"]"},"ev":[]},{"id":"adfecd2b1a8f8b37","parent":"0c6a48db0249bd41","name":"POST","kind":"CLIENT","s":30049,"d":1616512,"st":"UNSET","a":{"host":"127.0.0.1","method":"POST","outcome":"SUCCESS","status":"200","target.host":"127.0.0.1","target.port":"6073","target.scheme":"http","uri":"none"},"ev":[]}]},{"key":"truncated","label":"truncated (max_tokens)","trace":"e4a02d58d2ae72f6fbbe60c65f4e9a95","spans":[{"id":"ef6c8346e2d1054c","parent":"","name":"http post /support/{conversation}","kind":"SERVER","s":0,"d":5254025,"st":"UNSET","a":{"exception":"none","http.url":"/support/c-102","method":"POST","outcome":"SUCCESS","status":"200","uri":"/support/{conversation}"},"ev":[]},{"id":"d635b4556cc01ee8","parent":"ef6c8346e2d1054c","name":"spring_ai chat_client","kind":"INTERNAL","s":2719,"d":5248649,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.chat.client.advisors":"[\"MessageChatMemoryAdvisor\", \"Tool Calling Advisor\", \"QuestionAnswerAdvisor\", \"call\"]","spring.ai.chat.client.conversation.id":"c-102","spring.ai.chat.client.stream":"false","spring.ai.chat.client.tool.names":"[\"createReturnLabel\", \"findOrder\"]","spring.ai.kind":"chat_client"},"ev":[]},{"id":"b2af1cd45d3e516c","parent":"d635b4556cc01ee8","name":"message_chat_memory","kind":"INTERNAL","s":3083,"d":5247664,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"MessageChatMemoryAdvisor","spring.ai.advisor.order":"-2147483448","spring.ai.kind":"advisor"},"ev":[]},{"id":"1bedfc52423be5d3","parent":"b2af1cd45d3e516c","name":"tool _calling ","kind":"INTERNAL","s":3714,"d":5246472,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"Tool Calling Advisor","spring.ai.advisor.order":"-2147483348","spring.ai.kind":"advisor"},"ev":[]},{"id":"fec6b6cac2217a8f","parent":"1bedfc52423be5d3","name":"question_answer","kind":"INTERNAL","s":4194,"d":5245286,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"QuestionAnswerAdvisor","spring.ai.advisor.order":"0","spring.ai.kind":"advisor"},"ev":[]},{"id":"3606f9e5d7c399fd","parent":"fec6b6cac2217a8f","name":"embedding","kind":"INTERNAL","s":4541,"d":11565,"st":"UNSET","a":{"gen_ai.operation.name":"embedding","gen_ai.request.model":"none","gen_ai.response.model":"none","gen_ai.system":"onnx","gen_ai.usage.input_tokens":"0","gen_ai.usage.total_tokens":"0"},"ev":[]},{"id":"aed14012e53b9ca5","parent":"fec6b6cac2217a8f","name":"call","kind":"INTERNAL","s":19078,"d":5229801,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"call","spring.ai.advisor.order":"2147483647","spring.ai.kind":"advisor"},"ev":[]},{"id":"6b5c34eed4eb7fdc","parent":"aed14012e53b9ca5","name":"chat claude-opus-5-5","kind":"INTERNAL","s":21057,"d":5227155,"st":"UNSET","a":{"gen_ai.operation.name":"chat","gen_ai.request.max_tokens":"1024","gen_ai.request.model":"claude-opus-5-5","gen_ai.response.finish_reasons":"[\"max_tokens\"]","gen_ai.response.id":"msg_5","gen_ai.response.model":"claude-opus-5-5","gen_ai.system":"anthropic","gen_ai.usage.cache_creation.input_tokens":"0","gen_ai.usage.cache_read.input_tokens":"0","gen_ai.usage.input_tokens":"900","gen_ai.usage.output_tokens":"1024","gen_ai.usage.total_tokens":"1924","spring.ai.model.request.tool.names":"[\"findOrder\", \"createReturnLabel\"]"},"ev":[]},{"id":"8e2e775e46e54ddc","parent":"6b5c34eed4eb7fdc","name":"POST","kind":"CLIENT","s":23914,"d":5216335,"st":"UNSET","a":{"host":"127.0.0.1","method":"POST","outcome":"SUCCESS","status":"200","target.host":"127.0.0.1","target.port":"6073","target.scheme":"http","uri":"none"},"ev":[]}]},{"key":"rate-limited","label":"rate-limited (429, retried)","trace":"ea3f9b0341f61084b8c45ff3300a1bb8","spans":[{"id":"5384d9fc1d2cc11b","parent":"","name":"http post /support/{conversation}","kind":"SERVER","s":0,"d":1787198,"st":"UNSET","a":{"exception":"none","http.url":"/support/c-103","method":"POST","outcome":"SUCCESS","status":"200","uri":"/support/{conversation}"},"ev":[]},{"id":"33e83373fb9128cf","parent":"5384d9fc1d2cc11b","name":"spring_ai chat_client","kind":"INTERNAL","s":2140,"d":1783258,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.chat.client.advisors":"[\"MessageChatMemoryAdvisor\", \"Tool Calling Advisor\", \"QuestionAnswerAdvisor\", \"call\"]","spring.ai.chat.client.conversation.id":"c-103","spring.ai.chat.client.stream":"false","spring.ai.chat.client.tool.names":"[\"createReturnLabel\", \"findOrder\"]","spring.ai.kind":"chat_client"},"ev":[]},{"id":"5b341c9a5595959c","parent":"33e83373fb9128cf","name":"message_chat_memory","kind":"INTERNAL","s":2382,"d":1782334,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"MessageChatMemoryAdvisor","spring.ai.advisor.order":"-2147483448","spring.ai.kind":"advisor"},"ev":[]},{"id":"277e5a3d04f617de","parent":"5b341c9a5595959c","name":"tool _calling ","kind":"INTERNAL","s":3018,"d":1780893,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"Tool Calling Advisor","spring.ai.advisor.order":"-2147483348","spring.ai.kind":"advisor"},"ev":[]},{"id":"55f36237af2d86b5","parent":"277e5a3d04f617de","name":"question_answer","kind":"INTERNAL","s":3429,"d":1779676,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"QuestionAnswerAdvisor","spring.ai.advisor.order":"0","spring.ai.kind":"advisor"},"ev":[]},{"id":"694e125bc31de0c4","parent":"55f36237af2d86b5","name":"embedding","kind":"INTERNAL","s":3772,"d":11088,"st":"UNSET","a":{"gen_ai.operation.name":"embedding","gen_ai.request.model":"none","gen_ai.response.model":"none","gen_ai.system":"onnx","gen_ai.usage.input_tokens":"0","gen_ai.usage.total_tokens":"0"},"ev":[]},{"id":"d6e12d5b14e87f00","parent":"55f36237af2d86b5","name":"call","kind":"INTERNAL","s":17388,"d":1765133,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"call","spring.ai.advisor.order":"2147483647","spring.ai.kind":"advisor"},"ev":[]},{"id":"0b58d4d32ec15d38","parent":"d6e12d5b14e87f00","name":"chat claude-opus-5-5","kind":"INTERNAL","s":21928,"d":1760108,"st":"UNSET","a":{"gen_ai.operation.name":"chat","gen_ai.request.max_tokens":"1024","gen_ai.request.model":"claude-opus-5-5","gen_ai.response.finish_reasons":"[\"end_turn\"]","gen_ai.response.id":"msg_7","gen_ai.response.model":"claude-opus-5-5","gen_ai.system":"anthropic","gen_ai.usage.cache_creation.input_tokens":"0","gen_ai.usage.cache_read.input_tokens":"0","gen_ai.usage.input_tokens":"800","gen_ai.usage.output_tokens":"40","gen_ai.usage.total_tokens":"840","spring.ai.model.request.tool.names":"[\"findOrder\", \"createReturnLabel\"]"},"ev":[]},{"id":"e0bb1765259072d7","parent":"0b58d4d32ec15d38","name":"POST","kind":"CLIENT","s":25209,"d":8850,"st":"UNSET","a":{"host":"127.0.0.1","method":"POST","outcome":"CLIENT_ERROR","status":"429","target.host":"127.0.0.1","target.port":"6073","target.scheme":"http","uri":"none"},"ev":[]},{"id":"d2b57431b02736b9","parent":"0b58d4d32ec15d38","name":"POST","kind":"CLIENT","s":1069560,"d":710106,"st":"UNSET","a":{"host":"127.0.0.1","method":"POST","outcome":"SUCCESS","status":"200","target.host":"127.0.0.1","target.port":"6073","target.scheme":"http","uri":"none"},"ev":[]}]},{"key":"bad-request","label":"bad request (400)","trace":"bc2ba370b2cd922d7fca733e9074bb16","spans":[{"id":"0fa6013af9034ce5","parent":"","name":"http post /support/{conversation}","kind":"SERVER","s":0,"d":63429,"st":"ERROR","a":{"exception":"BadRequestException","http.url":"/support/c-104","method":"POST","outcome":"SERVER_ERROR","status":"500","uri":"/support/{conversation}"},"ev":[{"name":"exception","type":"com.anthropic.errors.BadRequestException","msg":"400 messages: text content blocks must be non-empty (request_id: req_fake_400, path: /v1/messages, type: invalid_request_error)","stackLen":8403,"stack":["com.anthropic.errors.BadRequestException: 400 messages: text content blocks must be non-empty (request_id: req_fake_400, path: /v1/messages, type: invalid_request_error)\r","\tat com.anthropic.errors.BadRequestException$Builder.build(BadRequestException.kt:80)\r","\tat com.anthropic.core.handlers.ErrorHandler$errorHandler$1.handle(ErrorHandler.kt:229)\r"]}]},{"id":"a267bc57c6976edd","parent":"0fa6013af9034ce5","name":"spring_ai chat_client","kind":"INTERNAL","s":4201,"d":51143,"st":"ERROR","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.chat.client.advisors":"[\"MessageChatMemoryAdvisor\", \"Tool Calling Advisor\", \"QuestionAnswerAdvisor\", \"call\"]","spring.ai.chat.client.conversation.id":"c-104","spring.ai.chat.client.stream":"false","spring.ai.chat.client.tool.names":"[\"createReturnLabel\", \"findOrder\"]","spring.ai.kind":"chat_client"},"ev":[{"name":"exception","type":"com.anthropic.errors.BadRequestException","msg":"400 messages: text content blocks must be non-empty (request_id: req_fake_400, path: /v1/messages, type: invalid_request_error)","stackLen":8403,"stack":["com.anthropic.errors.BadRequestException: 400 messages: text content blocks must be non-empty (request_id: req_fake_400, path: /v1/messages, type: invalid_request_error)\r","\tat com.anthropic.errors.BadRequestException$Builder.build(BadRequestException.kt:80)\r","\tat com.anthropic.core.handlers.ErrorHandler$errorHandler$1.handle(ErrorHandler.kt:229)\r"]}]},{"id":"b555777d53c50a02","parent":"a267bc57c6976edd","name":"message_chat_memory","kind":"INTERNAL","s":4369,"d":50094,"st":"ERROR","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"MessageChatMemoryAdvisor","spring.ai.advisor.order":"-2147483448","spring.ai.kind":"advisor"},"ev":[{"name":"exception","type":"com.anthropic.errors.BadRequestException","msg":"400 messages: text content blocks must be non-empty (request_id: req_fake_400, path: /v1/messages, type: invalid_request_error)","stackLen":8403,"stack":["com.anthropic.errors.BadRequestException: 400 messages: text content blocks must be non-empty (request_id: req_fake_400, path: /v1/messages, type: invalid_request_error)\r","\tat com.anthropic.errors.BadRequestException$Builder.build(BadRequestException.kt:80)\r","\tat com.anthropic.core.handlers.ErrorHandler$errorHandler$1.handle(ErrorHandler.kt:229)\r"]}]},{"id":"9d4a8bdb1d5070b7","parent":"b555777d53c50a02","name":"tool _calling ","kind":"INTERNAL","s":4672,"d":48988,"st":"ERROR","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"Tool Calling Advisor","spring.ai.advisor.order":"-2147483348","spring.ai.kind":"advisor"},"ev":[{"name":"exception","type":"com.anthropic.errors.BadRequestException","msg":"400 messages: text content blocks must be non-empty (request_id: req_fake_400, path: /v1/messages, type: invalid_request_error)","stackLen":8403,"stack":["com.anthropic.errors.BadRequestException: 400 messages: text content blocks must be non-empty (request_id: req_fake_400, path: /v1/messages, type: invalid_request_error)\r","\tat com.anthropic.errors.BadRequestException$Builder.build(BadRequestException.kt:80)\r","\tat com.anthropic.core.handlers.ErrorHandler$errorHandler$1.handle(ErrorHandler.kt:229)\r"]}]},{"id":"dfdb1b6071cdab5e","parent":"9d4a8bdb1d5070b7","name":"question_answer","kind":"INTERNAL","s":4871,"d":47952,"st":"ERROR","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"QuestionAnswerAdvisor","spring.ai.advisor.order":"0","spring.ai.kind":"advisor"},"ev":[{"name":"exception","type":"com.anthropic.errors.BadRequestException","msg":"400 messages: text content blocks must be non-empty (request_id: req_fake_400, path: /v1/messages, type: invalid_request_error)","stackLen":8403,"stack":["com.anthropic.errors.BadRequestException: 400 messages: text content blocks must be non-empty (request_id: req_fake_400, path: /v1/messages, type: invalid_request_error)\r","\tat com.anthropic.errors.BadRequestException$Builder.build(BadRequestException.kt:80)\r","\tat com.anthropic.core.handlers.ErrorHandler$errorHandler$1.handle(ErrorHandler.kt:229)\r"]}]},{"id":"870dbbf6ac9a8be5","parent":"dfdb1b6071cdab5e","name":"embedding","kind":"INTERNAL","s":5065,"d":18040,"st":"UNSET","a":{"gen_ai.operation.name":"embedding","gen_ai.request.model":"none","gen_ai.response.model":"none","gen_ai.system":"onnx","gen_ai.usage.input_tokens":"0","gen_ai.usage.total_tokens":"0"},"ev":[]},{"id":"b42bd07176e1cd8a","parent":"dfdb1b6071cdab5e","name":"call","kind":"INTERNAL","s":26165,"d":25740,"st":"ERROR","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"call","spring.ai.advisor.order":"2147483647","spring.ai.kind":"advisor"},"ev":[{"name":"exception","type":"com.anthropic.errors.BadRequestException","msg":"400 messages: text content blocks must be non-empty (request_id: req_fake_400, path: /v1/messages, type: invalid_request_error)","stackLen":8403,"stack":["com.anthropic.errors.BadRequestException: 400 messages: text content blocks must be non-empty (request_id: req_fake_400, path: /v1/messages, type: invalid_request_error)\r","\tat com.anthropic.errors.BadRequestException$Builder.build(BadRequestException.kt:80)\r","\tat com.anthropic.core.handlers.ErrorHandler$errorHandler$1.handle(ErrorHandler.kt:229)\r"]}]},{"id":"1b684551517a4599","parent":"b42bd07176e1cd8a","name":"chat claude-opus-5-5","kind":"INTERNAL","s":31545,"d":19121,"st":"ERROR","a":{"gen_ai.operation.name":"chat","gen_ai.request.max_tokens":"1024","gen_ai.request.model":"claude-opus-5-5","gen_ai.response.model":"none","gen_ai.system":"anthropic","spring.ai.model.request.tool.names":"[\"findOrder\", \"createReturnLabel\"]"},"ev":[{"name":"exception","type":"com.anthropic.errors.BadRequestException","msg":"400 messages: text content blocks must be non-empty (request_id: req_fake_400, path: /v1/messages, type: invalid_request_error)","stackLen":8403,"stack":["com.anthropic.errors.BadRequestException: 400 messages: text content blocks must be non-empty (request_id: req_fake_400, path: /v1/messages, type: invalid_request_error)\r","\tat com.anthropic.errors.BadRequestException$Builder.build(BadRequestException.kt:80)\r","\tat com.anthropic.core.handlers.ErrorHandler$errorHandler$1.handle(ErrorHandler.kt:229)\r"]}]},{"id":"de5075e4e79b26c1","parent":"1b684551517a4599","name":"POST","kind":"CLIENT","s":34362,"d":3084,"st":"UNSET","a":{"host":"127.0.0.1","method":"POST","outcome":"CLIENT_ERROR","status":"400","target.host":"127.0.0.1","target.port":"6073","target.scheme":"http","uri":"none"},"ev":[]}]},{"key":"stream","label":"streamed answer","trace":"7b24d1b494ac9a8427551a67de7a2170","spans":[{"id":"15e0a0ca388a03ea","parent":"","name":"http post /support/{conversation}/stream","kind":"SERVER","s":0,"d":2904870,"st":"UNSET","a":{"exception":"none","http.url":"/support/c-105/stream","method":"POST","outcome":"SUCCESS","status":"200","uri":"/support/{conversation}/stream"},"ev":[]},{"id":"a381971f3f635fb7","parent":"15e0a0ca388a03ea","name":"spring_ai chat_client","kind":"INTERNAL","s":38067,"d":2858531,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.chat.client.advisors":"[\"MessageChatMemoryAdvisor\", \"Tool Calling Advisor\", \"QuestionAnswerAdvisor\", \"stream\"]","spring.ai.chat.client.conversation.id":"c-105","spring.ai.chat.client.stream":"true","spring.ai.chat.client.tool.names":"[\"createReturnLabel\", \"findOrder\"]","spring.ai.kind":"chat_client"},"ev":[]},{"id":"136f8c3062a31dfb","parent":"a381971f3f635fb7","name":"message_chat_memory","kind":"INTERNAL","s":69762,"d":2827271,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"MessageChatMemoryAdvisor","spring.ai.advisor.order":"-2147483448","spring.ai.kind":"advisor"},"ev":[]},{"id":"7ae88d88a0e8b79f","parent":"136f8c3062a31dfb","name":"tool _calling ","kind":"INTERNAL","s":80240,"d":2817196,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"Tool Calling Advisor","spring.ai.advisor.order":"-2147483348","spring.ai.kind":"advisor"},"ev":[]},{"id":"62296c5f95c27d61","parent":"7ae88d88a0e8b79f","name":"question_answer","kind":"INTERNAL","s":94057,"d":2803848,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"QuestionAnswerAdvisor","spring.ai.advisor.order":"0","spring.ai.kind":"advisor"},"ev":[]},{"id":"1e5e8778d5497bc9","parent":"62296c5f95c27d61","name":"stream","kind":"INTERNAL","s":108836,"d":2789795,"st":"UNSET","a":{"gen_ai.operation.name":"framework","gen_ai.system":"spring_ai","spring.ai.advisor.name":"stream","spring.ai.advisor.order":"2147483647","spring.ai.kind":"advisor"},"ev":[]},{"id":"91a0f41097ab5b9c","parent":"1e5e8778d5497bc9","name":"chat claude-opus-5-5","kind":"INTERNAL","s":115613,"d":2780043,"st":"UNSET","a":{"gen_ai.operation.name":"chat","gen_ai.request.max_tokens":"1024","gen_ai.request.model":"claude-opus-5-5","gen_ai.request.stream":"true","gen_ai.response.finish_reasons":"[\"end_turn\"]","gen_ai.response.id":"msg_s1","gen_ai.response.model":"claude-opus-5-5","gen_ai.system":"anthropic","gen_ai.usage.input_tokens":"1200","gen_ai.usage.output_tokens":"52","gen_ai.usage.total_tokens":"1252","spring.ai.model.request.tool.names":"[\"findOrder\", \"createReturnLabel\"]"},"ev":[]},{"id":"ea5b64f1f834e427","parent":"91a0f41097ab5b9c","name":"POST","kind":"CLIENT","s":133401,"d":814710,"st":"UNSET","a":{"host":"127.0.0.1","method":"POST","outcome":"SUCCESS","status":"200","target.host":"127.0.0.1","target.port":"6073","target.scheme":"http","uri":"none"},"ev":[]}]}],"content":{"execute_tool findOrder":{"spring.ai.tool.call.arguments":"{\"orderId\":\"4812\"}","spring.ai.tool.call.result":"{\"id\":\"4812\",\"item\":\"jacket\",\"total\":94.90,\"delivered\":\"2026-12-02\",\"country\":\"DE\"}"},"execute_tool createReturnLabel":{"spring.ai.tool.call.arguments":"{\"orderId\":\"4812\"}","spring.ai.tool.call.result":"{\"label\":\"DHL-RL-55120\"}"}}};

  /* ---------- Trace structure (pure; as in OB3) ---------- */
  function index(spans) {
    var by = {}, kids = {}, roots = [];
    spans.forEach(function (s) { by[s.id] = s; kids[s.id] = []; });
    spans.forEach(function (s) { if (s.parent && by[s.parent]) kids[s.parent].push(s); else roots.push(s); });
    Object.keys(kids).forEach(function (k) { kids[k].sort(function (a, b) { return a.s - b.s; }); });
    roots.sort(function (a, b) { return a.s - b.s; });
    return { by: by, kids: kids, roots: roots };
  }
  function rows(spans) {
    var ix = index(spans), out = [];
    function visit(s, d) { out.push({ span: s, depth: d }); ix.kids[s.id].forEach(function (c) { visit(c, d + 1); }); }
    ix.roots.forEach(function (r) { visit(r, 0); });
    return out;
  }
  function unionLen(iv, lo, hi) {
    var xs = iv.map(function (p) { return [Math.max(lo, p[0]), Math.min(hi, p[1])]; }).filter(function (p) { return p[1] > p[0]; }).sort(function (a, b) { return a[0] - b[0]; });
    var tot = 0, cs = null, ce = null;
    xs.forEach(function (p) { if (cs === null || p[0] > ce) { if (cs !== null) tot += ce - cs; cs = p[0]; ce = p[1]; } else ce = Math.max(ce, p[1]); });
    if (cs !== null) tot += ce - cs;
    return tot;
  }

  /* ---------- What kind of work a span is ---------- */
  function category(s) {
    if (s.name.indexOf("chat ") === 0) return "model";
    if (s.name.indexOf("execute_tool") === 0) return "tool";
    if (s.name === "embedding" || s.name === "question_answer") return "retrieval";
    if (s.kind === "SERVER" || s.kind === "CLIENT") return "http";
    return "framework";
  }

  /* ---------- Tokens and cost (pure) ----------
     Spring AI's gen_ai.usage.input_tokens already includes the cached tokens
     (measured: 210 uncached + 2,300 read = 2,510), as the GenAI conventions require. */
  var PRICES = {
    opus: { label: "Claude Opus 5.5", input: 4, output: 20, write: 5, read: 0.20 },
    sonnet: { label: "Claude Sonnet 5.5", input: 2, output: 10, write: 2.5, read: 0.10 }
  };
  function num(a, k) { var v = a[k]; return v === undefined || v === "none" ? 0 : Number(v); }
  function usage(s) {
    var a = s.a, inp = num(a, "gen_ai.usage.input_tokens"), read = num(a, "gen_ai.usage.cache_read.input_tokens"), write = num(a, "gen_ai.usage.cache_creation.input_tokens");
    return { input: inp, read: read, write: write, uncached: inp - read - write, output: num(a, "gen_ai.usage.output_tokens") };
  }
  function cost(u, p) { return (u.uncached * p.input + u.write * p.write + u.read * p.read + u.output * p.output) / 1e6; }
  function naiveCost(u, p) { return (u.input * p.input + u.output * p.output) / 1e6; }
  function rollup(spans, p) {
    var r = { model: 0, tool: 0, retrieval: 0, http: 0, uncached: 0, read: 0, write: 0, output: 0, usd: 0, naive: 0, modelUs: 0, toolUs: 0, retrievalUs: 0 };
    var root = spans.filter(function (s) { return !s.parent; })[0];
    var iv = { model: [], tool: [], retrieval: [] };
    spans.forEach(function (s) {
      var c = category(s);
      if (c === "model") { r.model++; var u = usage(s); r.uncached += u.uncached; r.read += u.read; r.write += u.write; r.output += u.output; r.usd += cost(u, p); r.naive += naiveCost(u, p); iv.model.push([s.s, s.s + s.d]); }
      if (c === "tool") { r.tool++; iv.tool.push([s.s, s.s + s.d]); }
      if (s.name === "question_answer") r.retrieval++;
      if (s.name === "embedding") iv.retrieval.push([s.s, s.s + s.d]);
      if (s.kind === "CLIENT") r.http++;
    });
    r.modelUs = unionLen(iv.model, root.s, root.s + root.d);
    r.toolUs = unionLen(iv.tool, root.s, root.s + root.d);
    r.retrievalUs = unionLen(iv.retrieval, root.s, root.s + root.d);
    r.rootUs = root.d;
    return r;
  }

  /* ---------- The same span under the GenAI semantic conventions v0.1.0 (pure) ----------
     Returns rows { key, value, note, cls } with cls one of ok | ren | diff | miss | extra | fw. */
  function specView(s, ctx) {
    var a = s.a, out = [], c = category(s), seen = {};
    function row(key, value, note, cls) { out.push({ key: key, value: value, note: note, cls: cls }); }
    function take(k) { seen[k] = 1; return a[k]; }
    if (c === "model") {
      row("span name", s.name, "{gen_ai.operation.name} {gen_ai.request.model}", "ok");
      row("span kind", s.kind, "CLIENT expected for a model behind HTTP (INTERNAL is for in-process models)", "diff");
      row("gen_ai.operation.name", take("gen_ai.operation.name"), "Required", "ok");
      row("gen_ai.provider.name", take("gen_ai.system"), "Required. Spring AI writes the older gen_ai.system", "ren");
      ["gen_ai.request.model", "gen_ai.request.max_tokens", "gen_ai.request.stream", "gen_ai.response.id", "gen_ai.response.model", "gen_ai.response.finish_reasons", "gen_ai.usage.input_tokens", "gen_ai.usage.output_tokens"].forEach(function (k) {
        if (a[k] !== undefined) row(k, take(k), k === "gen_ai.usage.input_tokens" ? "includes cache reads and writes, as the Anthropic rules require" : k === "gen_ai.response.finish_reasons" ? "string[] in the conventions; a string here" : "", "ok");
      });
      if (a["gen_ai.usage.cache_read.input_tokens"] !== undefined) row("gen_ai.usage.cache_read.input_tokens", take("gen_ai.usage.cache_read.input_tokens"), a["gen_ai.usage.cache_read.input_tokens"] === "0" ? "recorded as 0; the conventions record it only when non-zero" : "", "ok");
      if (a["gen_ai.usage.cache_creation.input_tokens"] !== undefined) row("gen_ai.usage.cache_write.input_tokens", take("gen_ai.usage.cache_creation.input_tokens"), "renamed from cache_creation in v0.1.0", "ren");
      if (a["gen_ai.usage.total_tokens"] !== undefined) row("gen_ai.usage.total_tokens", take("gen_ai.usage.total_tokens"), "not in the conventions (derive it)", "extra");
      if (a["spring.ai.model.request.tool.names"] !== undefined) row("spring.ai.model.request.tool.names", take("spring.ai.model.request.tool.names"), "framework attribute; the conventions have opt-in gen_ai.tool.definitions", "fw");
      row("gen_ai.conversation.id", ctx.conv ? "(" + ctx.conv + " is on the ChatClient span)" : "—", "Conditionally Required when available", "miss");
      row("server.address", "—", "Recommended (api.anthropic.com in production)", "miss");
      if (s.st === "ERROR") row("error.type", "—", "Conditionally Required on failure (here: BadRequestException, only as the metric tag error)", "miss");
      if (a["gen_ai.request.stream"] === "true") row("gen_ai.response.time_to_first_chunk", "—", "Recommended for streams; Spring AI does not record it", "miss");
    } else if (c === "tool") {
      row("span name", s.name, "execute_tool {gen_ai.tool.name}", "ok");
      row("span kind", s.kind, "INTERNAL", "ok");
      row("gen_ai.operation.name", take("gen_ai.operation.name"), "Required", "ok");
      row("gen_ai.tool.name", take("spring.ai.tool.definition.name"), "Required. Spring AI: spring.ai.tool.definition.name", "ren");
      row("gen_ai.tool.call.id", take("spring.ai.tool.call.id"), "Conditionally Required. Spring AI: spring.ai.tool.call.id", "ren");
      row("gen_ai.tool.description", take("spring.ai.tool.definition.description"), "Recommended. Spring AI: spring.ai.tool.definition.description", "ren");
      row("gen_ai.tool.type", take("spring.ai.tool.type"), "Recommended. Spring AI: spring.ai.tool.type", "ren");
      if (a["spring.ai.tool.call.arguments"] !== undefined) row("gen_ai.tool.call.arguments", take("spring.ai.tool.call.arguments"), "Opt-In content. Spring AI: spring.ai.tool.call.arguments", "ren");
      if (a["spring.ai.tool.call.result"] !== undefined) row("gen_ai.tool.call.result", take("spring.ai.tool.call.result"), "Opt-In content. Spring AI: spring.ai.tool.call.result", "ren");
      row("spring.ai.tool.definition.schema", take("spring.ai.tool.definition.schema"), "framework attribute (241 characters on every tool span)", "fw");
      take("gen_ai.system"); take("spring.ai.kind");
      row("gen_ai.conversation.id", "—", "Conditionally Required when available", "miss");
    } else if (s.name === "embedding") {
      row("span name", s.name, "embeddings {gen_ai.request.model}", "diff");
      row("gen_ai.operation.name", take("gen_ai.operation.name"), "the conventions' value is embeddings", "ren");
      row("gen_ai.provider.name", take("gen_ai.system"), "Required. Spring AI writes gen_ai.system", "ren");
      row("gen_ai.request.model", take("gen_ai.request.model"), "the local ONNX model reports no name", "miss");
      row("gen_ai.usage.input_tokens", take("gen_ai.usage.input_tokens"), "the local model reports no usage", "ok");
      take("gen_ai.response.model"); take("gen_ai.usage.total_tokens");
    } else if (s.name === "question_answer") {
      row("span name", "retrieval", "the conventions' gen_ai.retrieval span; Spring AI records an advisor span", "ren");
      row("gen_ai.operation.name", "retrieval", "Spring AI: framework", "ren");
      row("gen_ai.retrieval.top_k", "2 (configured)", "Recommended; not recorded", "miss");
      row("spring.ai.advisor.name", take("spring.ai.advisor.name"), "framework attribute", "fw");
      take("gen_ai.operation.name"); take("gen_ai.system"); take("spring.ai.advisor.order"); take("spring.ai.kind");
    } else if (c === "framework") {
      row("(no GenAI span type)", s.name, s.name.indexOf("chat_client") >= 0 ? "a whole ChatClient call; the closest type is the in-process invoke_agent span" : "an advisor: framework-specific, no equivalent in the conventions", "fw");
    } else {
      row("(not a GenAI span)", s.name, "HTTP semantic conventions apply", "fw");
    }
    Object.keys(a).forEach(function (k) { if (!seen[k] && (c === "model" || c === "tool" || c === "retrieval")) row(k, a[k], "kept as is", "fw"); });
    return out;
  }

  /* ---------- Statistics ---------- */
  function wilson(k, n, z) {
    z = z || 1.96;
    if (!n) return { p: NaN, lo: 0, hi: 1 };
    var p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
    return { p: p, lo: Math.max(0, c - h), hi: Math.min(1, c + h) };
  }
  function mulberry(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function binom(r, n, p) { var k = 0; if (n > 400) { var m = n * p, sd = Math.sqrt(n * p * (1 - p)), g = Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); return Math.max(0, Math.min(n, Math.round(m + sd * g))); } for (var i = 0; i < n; i++) if (r() < p) k++; return k; }

  /* ---------- One simulated day (pure) ----------
     5-minute steps. Assumptions (stated in the lab):
       traffic: peak × (0.25 + 0.75 × max(0, sin(π(t−6)/16))^1.5), ±8% noise; peak at 14:00
       per model call: 2,400 input tokens, 1,800 of them a cacheable prefix (95% read, 5% written)
       per request: 1.6 model calls; 50 output tokens per tool round, 180 in the final answer
       quality: 92% of judged answers pass; 0.3% truncated (finish reason max_tokens)
       incidents: cache prefix broken from 09:00 (every call writes the prefix);
                  prompt change from 13:00 (final answers 420 tokens, 5% truncated, 84% pass);
                  tool outage 17:00–18:30 (3.2 model calls per request, 35% of tool calls fail, 80% pass)
       judge: a cheaper model judges a random sample of answers, 2,500 input + 150 output tokens each at $0.10/$0.50 per M */
  var P = PRICES.opus, STEP = 5, N = 288;
  function simulateDay(cfg) {
    var r = mulberry(cfg.seed || 7), out = { t: [], req: [], usd: [], calls: [], outTok: [], trunc: [], toolErr: [], judged: [], passed: [] };
    for (var i = 0; i < N; i++) {
      var t = i * STEP / 60, shape = 0.25 + 0.75 * Math.pow(Math.max(0, Math.sin(Math.PI * (t - 6) / 16)), 1.5);
      var req = Math.max(1, Math.round(cfg.peak * STEP * shape * (1 + 0.08 * (2 * r() - 1))));
      var cache = !(cfg.cache && t >= 9), prompt = cfg.prompt && t >= 13, tool = cfg.tool && t >= 17 && t < 18.5;
      var calls = tool ? 3.2 : 1.6, finalOut = prompt ? 420 : 180;
      var readShare = cache ? 0.95 : 0, writeShare = 1 - readShare;
      var perCall = (600 * P.input + 1800 * (readShare * P.read + writeShare * P.write)) / 1e6;
      var outTok = finalOut + (calls - 1) * 50, usd = req * (calls * perCall + outTok * P.output / 1e6);
      var pass = tool ? 0.80 : prompt ? 0.84 : 0.92, truncP = prompt ? 0.05 : 0.003;
      var judged = Math.round(req * cfg.judge), passed = binom(r, judged, pass);
      out.t.push(t); out.req.push(req); out.usd.push(usd); out.calls.push(calls); out.outTok.push(outTok);
      out.trunc.push(binom(r, req, truncP)); out.toolErr.push(tool ? 0.35 : 0.01); out.judged.push(judged); out.passed.push(passed);
    }
    return out;
  }
  /* Burn rate of the spend budget over a window ending at step i (OB1): spend in window ÷ (budget × window/24h). */
  function burn(sim, i, windowSteps, budget) {
    var s = 0, n = 0;
    for (var j = Math.max(0, i - windowSteps + 1); j <= i; j++) { s += sim.usd[j]; n++; }
    return s / (budget * n * STEP / 60 / 24);
  }
  function firstFire(sim, budget, longSteps, shortSteps, thr) {
    for (var i = 0; i < N; i++) if (burn(sim, i, longSteps, budget) > thr && burn(sim, i, shortSteps, budget) > thr) return i;
    return -1;
  }
  function hourly(sim) {
    var h = [];
    for (var k = 0; k < 24; k++) {
      var o = { usd: 0, req: 0, judged: 0, passed: 0, trunc: 0 };
      for (var j = k * 12; j < k * 12 + 12; j++) { o.usd += sim.usd[j]; o.req += sim.req[j]; o.judged += sim.judged[j]; o.passed += sim.passed[j]; o.trunc += sim.trunc[j]; }
      o.ci = wilson(o.passed, o.judged); h.push(o);
    }
    return h;
  }
  /* First hour, at or after `fromHour`, whose 95% interval lies entirely below the target. */
  function detectHour(h, fromHour, target) { for (var k = fromHour; k < 24; k++) if (h[k].judged && h[k].ci.hi < target) return k; return -1; }

  if (typeof module !== "undefined" && module.exports) { module.exports = { DATA: DATA, rows: rows, unionLen: unionLen, category: category, usage: usage, cost: cost, naiveCost: naiveCost, rollup: rollup, specView: specView, PRICES: PRICES, wilson: wilson, simulateDay: simulateDay, burn: burn, firstFire: firstFire, hourly: hourly, detectHour: detectHour }; return; }

  MK.css([
    ".ob-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 0 10px}",
    ".ob-row .lbl{font-size:12.5px;color:var(--muted);min-width:6.5em}",
    ".sb-msg{font-size:13.5px;color:var(--text-2);margin:10px 0}",
    ".wf{border:1px solid var(--border);border-radius:10px;background:var(--bg-2);padding:6px 0;margin-top:8px}",
    ".wf-axis,.wf-row{display:grid;grid-template-columns:minmax(170px,38%) 1fr;align-items:center;gap:8px;padding:0 10px}",
    ".wf-axis{font-family:var(--font-mono);font-size:10.5px;color:var(--muted);height:20px}",
    ".wf-axis .wf-track{height:20px;border-bottom:1px solid var(--border)}",
    ".wf-tick{position:absolute;top:3px;transform:translateX(-50%);white-space:nowrap}",
    ".wf-tick.first{transform:none}",
    ".wf-row{width:100%;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer;min-height:28px;border-radius:0}",
    ".wf-row:hover{background:rgba(var(--phase-rgb),.06)}",
    ".wf-row.sel{background:rgba(var(--phase-rgb),.13)}",
    ".wf-row:focus-visible{outline:2px solid rgb(var(--phase-rgb));outline-offset:-2px}",
    ".wf-name{font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:6px;min-width:0}",
    ".wf-name em{font-style:normal;font-family:var(--font-mono);font-size:10px;color:var(--muted)}",
    ".wf-name span.nm{overflow:hidden;text-overflow:ellipsis}",
    ".wf-dot{width:9px;height:9px;border-radius:50%;flex:none}",
    ".wf-track{position:relative;height:28px}",
    ".wf-bar{position:absolute;top:8px;height:12px;border-radius:3px;min-width:2px}",
    ".wf-bar.err{box-shadow:0 0 0 2px var(--red)}",
    ".wf-dur{position:absolute;top:7px;font-family:var(--font-mono);font-size:10.5px;color:var(--text-2);white-space:nowrap}",
    ".wf-dur.in{color:#fff;top:8px;font-size:10px;line-height:12px;text-shadow:0 0 2px rgba(0,0,0,.35)}",
    ".wf-tok{font-family:var(--font-mono);font-size:10px;color:var(--muted);margin-left:auto;padding-left:6px;flex:none}",
    ".wf-grid{position:absolute;top:0;bottom:0;width:1px;background:var(--border);opacity:.6}",
    ".wf-detail{margin-top:12px;border:1px solid var(--border);border-radius:10px;padding:12px 14px;font-size:13px}",
    ".wf-detail h5{margin:0 0 8px;font-size:14px}",
    ".wf-kv{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:3px 14px;font-size:12.5px}",
    ".wf-kv dt{color:var(--muted)}",
    ".wf-kv dd{margin:0;font-family:var(--font-mono);font-size:12px;overflow-wrap:anywhere}",
    ".wf-ev{margin-top:8px;font-family:var(--font-mono);font-size:11.5px;background:var(--bg-2);border-radius:8px;padding:8px 10px;overflow-wrap:anywhere;white-space:pre-wrap;color:var(--text-2)}",
    ".sv{width:100%;border-collapse:collapse;font-size:12.5px}",
    ".sv td{padding:5px 6px;border-bottom:1px solid var(--border);vertical-align:top}",
    ".sv td.k{font-family:var(--font-mono);font-size:11.5px;overflow-wrap:anywhere;width:34%}",
    ".sv td.v{font-family:var(--font-mono);font-size:11.5px;overflow-wrap:anywhere;width:28%}",
    ".sv td.n{color:var(--text-2)}",
    ".sv .tag{display:inline-block;font-size:10px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;border-radius:4px;padding:1px 5px;margin-right:6px}",
    ".sv .ok .tag{background:rgba(16,185,129,.15);color:#059669}",
    ".sv .ren .tag{background:rgba(59,130,246,.15);color:#2563eb}",
    ".sv .miss .tag,.sv .diff .tag{background:rgba(239,68,68,.14);color:var(--red)}",
    ".sv .extra .tag{background:rgba(217,119,6,.15);color:#b45309}",
    ".sv .fw .tag{background:var(--bg-2);color:var(--muted);border:1px solid var(--border)}",
    ".ob-legend{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--muted);margin-top:6px}",
    ".ob-legend i{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:5px;vertical-align:-1px}",
    ".ob-legend i.ln{width:14px;height:3px;border-radius:2px;vertical-align:3px}",
    ".ob-legend i.sq{border-radius:2px}",
    ".ob-chart{width:100%;height:auto;display:block;margin-top:10px;border:1px solid var(--border);border-radius:10px;background:var(--bg-2)}",
    ".ob-chart text{font-family:var(--font-mono);font-size:10.5px;fill:var(--muted)}",
    ".ob-chart text.ttl{fill:var(--text-2)}",
    "#demo-llmtrace .readout b,#demo-spend .readout b{overflow-wrap:anywhere}",
    "@media (max-width:640px){.wf-axis,.wf-row{grid-template-columns:1fr;gap:0;padding:2px 8px}.wf-axis .wf-lab{display:none}.wf-name{font-size:12px}.wf-track{height:24px}.wf-bar{top:6px}.wf-dur{top:5px}.sv td.k{width:auto}.sv td.v{width:auto}.sv tr{display:block;border-bottom:1px solid var(--border);padding:3px 0}.sv td{display:block;border-bottom:0;padding:2px 6px}.sv td.k{overflow-wrap:normal;word-break:normal}.sv td.v{color:var(--text-2)}.sv td.n:empty{display:none}}"
  ]);

  var CAT = { model: { col: "rgb(var(--phase-rgb))", label: "model call" }, tool: { col: "#d97706", label: "tool" }, retrieval: { col: "#10b981", label: "retrieval" }, framework: { col: "#94a3b8", label: "ChatClient / advisor" }, http: { col: "#3b82f6", label: "HTTP" } };
  function ms(us) { var m = us / 1000; return (m >= 100 ? m.toFixed(0) : m >= 10 ? m.toFixed(1) : m.toFixed(2)) + " ms"; }
  function usd(x) { return "$" + (x >= 100 ? x.toFixed(0) : x >= 1 ? x.toFixed(2) : x.toFixed(5)); }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function niceStep(span, n) { var raw = span / n, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; }
  function k(x) { return Math.round(x).toLocaleString("en-US"); }

  /* ======================================================================
     LLM Trace Explorer
     ====================================================================== */
  function traceLab() {
    var root = MK.mount("demo-llmtrace",
      `<p class="demo-desc">Six real requests to a Spring AI support assistant (RAG over help articles, chat memory, two tools), recorded as OpenTelemetry spans. Each row is a span; colour shows the kind of work. Click a row for its attributes, either as Spring AI 2.1.1 wrote them or mapped to the OpenTelemetry GenAI conventions v0.1.0, with what is renamed, missing or framework-specific. Token counts come from the scripted model stand-in; the costs are what those tokens would cost at list prices.</p>
       <div class="ob-row"><span class="lbl">request</span><span id="lt-c"></span></div>
       <div class="ob-row"><span class="lbl">attributes</span><span id="lt-v"></span></div>
       <div class="ob-row"><span class="lbl">priced as</span><span id="lt-p"></span></div>
       <div class="ob-row"><span class="lbl">options</span><span id="lt-o" style="display:flex;flex-wrap:wrap;gap:6px"></span></div>
       <div class="ob-legend">${Object.keys(CAT).map(function (c) { return '<span><i class="sq" style="background:' + CAT[c].col + '"></i>' + CAT[c].label + "</span>"; }).join("")}<span><i style="background:transparent;box-shadow:0 0 0 2px var(--red)"></i>status ERROR</span></div>
       <div class="wf" id="lt-w"></div>
       <div class="readout"><div><span>request duration</span><b id="lt-d" class="hl"></b></div><div><span>time in model calls</span><b id="lt-m"></b></div><div><span>model · tool · retrieval calls</span><b id="lt-n"></b></div><div><span>input tokens: uncached · cache read · write</span><b id="lt-t"></b></div><div><span>output tokens</span><b id="lt-o2"></b></div><div><span>cost of this request</span><b id="lt-u" class="hl"></b></div></div>
       <div class="wf-detail" id="lt-x" aria-live="polite"></div>
       <p class="sb-msg" id="lt-msg" aria-live="polite"></p>`);
    if (!root) return;
    var ci = 0, view = "spring", price = "opus", showHttp = true, content = false, sel = null;
    MK.chips(root.querySelector("#lt-c"), DATA.cases.map(function (c, i) { return { label: c.label, value: i }; }), ci, function (v) { ci = v; sel = null; draw(); });
    MK.chips(root.querySelector("#lt-v"), [{ label: "as Spring AI records them", value: "spring" }, { label: "GenAI conventions v0.1.0", value: "spec" }], view, function (v) { view = v; draw(); });
    MK.chips(root.querySelector("#lt-p"), [{ label: PRICES.opus.label, value: "opus" }, { label: PRICES.sonnet.label, value: "sonnet" }], price, function (v) { price = v; draw(); });
    var ob = root.querySelector("#lt-o");
    [["HTTP spans", true, function (on) { showHttp = on; draw(); }], ["capture tool content", false, function (on) { content = on; draw(); }]].forEach(function (o) {
      var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = o[0]; ob.appendChild(b); MK.toggle(b, o[1], o[2]);
    });
    function spansOf(c) {
      return c.spans.map(function (s) {
        if (!content || !DATA.content[s.name] || c.key !== "return") return s;
        var a = {}; Object.keys(s.a).forEach(function (k2) { a[k2] = s.a[k2]; }); Object.keys(DATA.content[s.name]).forEach(function (k2) { a[k2] = DATA.content[s.name][k2]; });
        return { id: s.id, parent: s.parent, name: s.name, kind: s.kind, s: s.s, d: s.d, st: s.st, a: a, ev: s.ev };
      });
    }
    function draw() {
      var c = DATA.cases[ci], all = spansOf(c), p = PRICES[price];
      var shown = showHttp ? all : all.filter(function (s) { return !(s.kind === "CLIENT"); });
      var rs = rows(shown), rootSpan = rs[0].span, end = Math.max.apply(null, all.map(function (s) { return s.s + s.d; }));
      if (!sel || !shown.some(function (s) { return s.id === sel; })) sel = (shown.filter(function (s) { return category(s) === "model"; })[0] || rootSpan).id;
      var span = end * 1.04, step = niceStep(span / 1000, 5) * 1000;
      function X(t) { return (t / span * 100).toFixed(3) + "%"; }
      var grid = "", ticks = "";
      for (var t = 0; t <= span; t += step) { grid += '<span class="wf-grid" style="left:' + X(t) + '"></span>'; if (t / span < 0.9) ticks += '<span class="wf-tick' + (t === 0 ? " first" : "") + '" style="left:' + X(t) + '">' + (step >= 1e6 ? (t / 1e6).toFixed(0) + " s" : Math.round(t / 1000) + " ms") + "</span>"; }
      var h = '<div class="wf-axis"><span class="wf-lab">span</span><span class="wf-track">' + ticks + "</span></div>";
      rs.forEach(function (r) {
        var s = r.span, cat = category(s), col = CAT[cat].col, right = (s.s + s.d) / span > 0.78;
        var bar = '<span class="wf-bar' + (s.st === "ERROR" ? " err" : "") + '" style="left:' + X(s.s) + ";width:" + X(s.d) + ";background:" + col + '"></span>';
        var inside = s.d / span > 0.2, dur = inside ? '<span class="wf-dur in" style="left:calc(' + X(s.s) + ' + 6px)">' + ms(s.d) + "</span>"
          : '<span class="wf-dur" style="' + (right ? "right:" + (100 - s.s / span * 100).toFixed(2) + "%;margin-right:6px" : "left:calc(" + X(s.s + s.d) + " + 6px)") + '">' + ms(s.d) + "</span>";
        var tok = cat === "model" ? '<span class="wf-tok">' + k(usage(s).input) + "→" + k(usage(s).output) + "</span>" : "";
        h += '<button type="button" class="wf-row' + (s.id === sel ? " sel" : "") + '" data-id="' + s.id + '" aria-pressed="' + (s.id === sel) + '"><span class="wf-name" style="padding-left:' + (r.depth * 11) + 'px"><i class="wf-dot" style="background:' + col + '"></i><span class="nm">' + esc(s.name) + "</span><em>" + s.kind.toLowerCase() + "</em>" + tok + '</span><span class="wf-track">' + grid + bar + dur + "</span></button>";
      });
      var w = root.querySelector("#lt-w"); w.innerHTML = h;
      w.querySelectorAll(".wf-row").forEach(function (b) { b.addEventListener("click", function () { sel = b.getAttribute("data-id"); draw(); }); });
      var R = rollup(all, p);
      root.querySelector("#lt-d").textContent = ms(R.rootUs);
      root.querySelector("#lt-m").textContent = ms(R.modelUs) + " (" + Math.round(R.modelUs / R.rootUs * 100) + "%)";
      root.querySelector("#lt-n").textContent = R.model + " · " + R.tool + " · " + R.retrieval;
      root.querySelector("#lt-t").textContent = k(R.uncached) + " · " + k(R.read) + " · " + k(R.write);
      root.querySelector("#lt-o2").textContent = k(R.output);
      root.querySelector("#lt-u").textContent = R.usd > 0 ? usd(R.usd) + (R.read ? " (" + usd(R.naive) + " if cache reads were priced as input)" : "") : "$0 (no tokens)";
      var conv = (all.filter(function (s) { return s.a["spring.ai.chat.client.conversation.id"]; })[0] || { a: {} }).a["spring.ai.chat.client.conversation.id"];
      detail(all.filter(function (s) { return s.id === sel; })[0], c, conv, p);
      var msg;
      if (c.key === "return") msg = "Three model calls, two tools, and three retrievals: the QuestionAnswerAdvisor runs at order 0, inside the Tool Calling Advisor's loop, so it searches the knowledge base again on every round. Model calls take " + Math.round(R.modelUs / R.rootUs * 100) + "% of the request; tools and retrieval together under 5%. Note the first model call: 1.5 s pass between the chat span starting and its HTTP request, the first call after start-up.";
      else if (c.key === "followup-cached") msg = "2,300 of the 2,510 input tokens were read from the prompt cache. Spring AI counts them in gen_ai.usage.input_tokens, so a cost formula that prices all input at the input rate overstates this call almost four times.";
      else if (c.key === "truncated") msg = "HTTP 200, status UNSET, no exception, and yet the answer is cut off: finish_reasons is max_tokens and output_tokens equals the request's max_tokens (1,024). Only the attributes reveal it, so count finish reasons as a metric.";
      else if (c.key === "rate-limited") msg = "One chat span, two HTTP spans: a 429 that took " + ms(c.spans.filter(function (s) { return s.kind === "CLIENT"; })[0].d) + ", a one-second wait (retry-after: 1), then the successful request. The chat span covers the retry, as the conventions require, and nothing on it says a retry happened; the HTTP spans and the x-stainless-retry-count header do.";
      else if (c.key === "bad-request") msg = "A 400 from the API ends seven spans with status ERROR, and every one of them carries the same exception event with an 8,403-character stack trace: about 59 KB of stack traces for one failed request. The chat span has no error.type attribute; the error appears only in the metric tag error=BadRequestException.";
      else msg = "A stream: the chat span lasts as long as the whole stream (" + ms(c.spans.filter(function (s) { return category(s) === "model"; })[0].d) + "), while its HTTP span ends when the response headers arrive (" + ms(c.spans.filter(function (s) { return s.kind === "CLIENT"; })[0].d) + "). Nothing records the time to the first chunk; OB5.2 adds it.";
      if (view === "spec") msg += " In the conventions view, blue rows are renamed, red ones missing or different, grey ones framework-specific.";
      root.querySelector("#lt-msg").textContent = msg;
    }
    function detail(s, c, conv, p) {
      var cat = category(s), h = "<h5>" + esc(s.name) + '</h5><dl class="wf-kv"><dt>kind</dt><dd>' + s.kind + "</dd><dt>duration</dt><dd>" + ms(s.d) + "</dd><dt>status</dt><dd>" + s.st + "</dd>";
      if (cat === "model") { var u = usage(s); h += "<dt>cost</dt><dd>" + usd(cost(u, p)) + " = (" + k(u.uncached) + " × " + p.input + " + " + k(u.write) + " × " + p.write + " + " + k(u.read) + " × " + p.read + " + " + k(u.output) + " × " + p.output + ") / 1,000,000</dd>"; }
      h += "</dl>";
      if (view === "spring") {
        var ak = Object.keys(s.a).sort();
        h += '<h5 style="margin-top:12px">attributes</h5>' + (ak.length ? '<dl class="wf-kv">' + ak.map(function (k2) { return "<dt>" + esc(k2) + "</dt><dd>" + esc(s.a[k2]) + "</dd>"; }).join("") + "</dl>" : '<p class="muted" style="margin:0;font-size:12.5px">none</p>');
      } else {
        h += '<h5 style="margin-top:12px">mapped to the GenAI conventions v0.1.0</h5><table class="sv"><tbody>' + specView(s, { conv: conv }).map(function (r) {
          var tag = { ok: "ok", ren: "renamed", diff: "differs", miss: "missing", extra: "extra", fw: "framework" }[r.cls];
          return '<tr class="' + r.cls + '"><td class="k"><span class="tag">' + tag + "</span>" + esc(r.key) + '</td><td class="v">' + esc(r.value === undefined ? "—" : r.value) + '</td><td class="n">' + esc(r.note) + "</td></tr>";
        }).join("") + "</tbody></table>";
      }
      s.ev.forEach(function (e) { h += '<div class="wf-ev">event "' + esc(e.name) + '"\nexception.type = ' + esc(e.type) + "\nexception.message = " + esc(e.msg.length > 120 ? e.msg.slice(0, 120) + "…" : e.msg) + "\nexception.stacktrace = " + esc(e.stack.slice(0, 2).join("\n")) + "\n    … (" + e.stackLen.toLocaleString("en-US") + " characters)</div>"; });
      root.querySelector("#lt-x").innerHTML = h;
    }
    draw();
  }

  /* ======================================================================
     Spend & Quality Monitor
     ====================================================================== */
  function spendLab() {
    var root = MK.mount("demo-spend",
      `<p class="demo-desc">A simulated day of the support assistant in production. Switch incidents on, set the daily budget and the share of answers a judge model checks, and see what the dashboards show and when each alert would fire. Spend alerts are burn-rate alerts on the budget (OB1); the quality panel shows the hourly judged pass rate with its 95% confidence interval. The traffic, token and quality numbers are stated assumptions, not measurements.</p>
       <div class="ob-row"><span class="lbl">incidents</span><span id="sp-i" style="display:flex;flex-wrap:wrap;gap:6px"></span></div>
       <div class="ob-row"><span class="lbl">randomness</span><span id="sp-day"></span></div>
       <div class="demo-split"><div>${MK.slider("sp-r", "peak requests per minute", 10, 300, 10, 60)}</div><div>${MK.slider("sp-b", "daily budget ($)", 100, 3000, 50, 600)}</div></div>
       <div>${MK.slider("sp-j", "share of answers judged (%)", 0.2, 20, 0.2, 2)}</div>
       <svg class="ob-chart" id="sp-c1" viewBox="0 0 720 230" role="img" aria-label="Spend per hour against the budget"></svg>
       <div class="ob-legend" id="sp-inc"></div>
       <div class="ob-legend"><span><i class="sq" style="background:rgb(var(--phase-rgb))"></i>spend per hour</span><span><i class="ln" style="background:var(--text-2)"></i>budget ÷ 24</span><span><i class="sq" style="background:var(--red)"></i>fast alert (1 h and 5 min burn &gt; 4)</span><span><i class="sq" style="background:#d97706"></i>slow alert (6 h and 30 min burn &gt; 1.5)</span></div>
       <svg class="ob-chart" id="sp-c2" viewBox="0 0 720 230" role="img" aria-label="Judged pass rate per hour with confidence intervals"></svg>
       <div class="ob-legend"><span><i style="background:#3b82f6"></i>judged pass rate, 95% interval</span><span><i class="ln" style="background:var(--red)"></i>target 90%</span><span><i class="ln" style="background:#d97706"></i>truncated answers (%, right axis)</span></div>
       <div class="readout"><div><span>spend today</span><b id="sp-s" class="hl"></b></div><div><span>requests · cost per request</span><b id="sp-q"></b></div><div><span>answers judged · judge cost</span><b id="sp-jc"></b></div><div><span>first spend alert</span><b id="sp-a"></b></div><div><span>quality drop detected</span><b id="sp-d"></b></div></div>
       <p class="sb-msg" id="sp-msg" aria-live="polite"></p>`);
    if (!root) return;
    var cfg = { peak: 60, budget: 600, judge: 0.02, cache: true, prompt: true, tool: false, seed: 7 };
    var holder = root.querySelector("#sp-i");
    [["cache", "cache prefix broken at 09:00"], ["prompt", "prompt change at 13:00"], ["tool", "tool outage 17:00–18:30"]].forEach(function (p) {
      var b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = p[1]; holder.appendChild(b); MK.toggle(b, cfg[p[0]], function (on) { cfg[p[0]] = on; draw(); });
    });
    var dayBtn = document.createElement("button"); dayBtn.type = "button"; dayBtn.className = "chip"; dayBtn.textContent = "↻ another day (day 1)";
    root.querySelector("#sp-day").appendChild(dayBtn);
    dayBtn.addEventListener("click", function () { cfg.seed++; dayBtn.textContent = "↻ another day (day " + (cfg.seed - 6) + ")"; draw(); });
    MK.bind(root, "sp-r", null, function (v) { cfg.peak = v; draw(); });
    MK.bind(root, "sp-b", function (v) { return "$" + v.toLocaleString("en-US"); }, function (v) { cfg.budget = v; draw(); });
    MK.bind(root, "sp-j", function (v) { return v.toFixed(1) + "%"; }, function (v) { cfg.judge = v / 100; draw(); });
    function hhmm(i) { var m = i * STEP; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); }
    function frame(svg, title, narrow) {
      var W = narrow ? 380 : 720, H = narrow ? 240 : 230; svg.setAttribute("viewBox", "0 0 " + W + " " + H);
      return { W: W, H: H, L: 50, R: narrow ? 40 : 46, T: 24, B: 24 };
    }
    function hourAxis(f, narrow) {
      var s = "";
      for (var hh = 0; hh <= 24; hh += narrow ? 6 : 3) { var x = f.L + hh / 24 * (f.W - f.L - f.R); s += '<text x="' + x + '" y="' + (f.H - 6) + '" text-anchor="' + (hh === 0 ? "start" : hh === 24 ? "end" : "middle") + '">' + String(hh).padStart(2, "0") + ":00</text>"; }
      return s;
    }
    function bands(f, X) {
      var s = "";
      if (cfg.cache) s += '<rect x="' + X(9) + '" y="' + f.T + '" width="' + (X(24) - X(9)) + '" height="3" fill="#3b82f6" opacity=".55"/>';
      if (cfg.prompt) s += '<rect x="' + X(13) + '" y="' + (f.T + 4) + '" width="' + (X(24) - X(13)) + '" height="3" fill="#8b5cf6" opacity=".55"/>';
      if (cfg.tool) s += '<rect x="' + X(17) + '" y="' + (f.T + 8) + '" width="' + (X(18.5) - X(17)) + '" height="3" fill="#d97706" opacity=".7"/>';
      return s;
    }
    function draw() {
      var narrow = root.clientWidth < 560, sim = simulateDay(cfg), h = hourly(sim);
      // spend chart
      var f = frame(root.querySelector("#sp-c1"), "", narrow), X = function (hr) { return f.L + hr / 24 * (f.W - f.L - f.R); };
      var maxU = Math.max(cfg.budget / 24 * 1.2, Math.max.apply(null, h.map(function (o) { return o.usd; })) * 1.1), stp = niceStep(maxU, 4); maxU = Math.ceil(maxU / stp) * stp;
      var Y = function (v) { return f.T + 12 + (1 - v / maxU) * (f.H - f.B - f.T - 12); };
      var s = '<text class="ttl" x="' + f.L + '" y="14">spend per hour ($)</text>';
      for (var v = 0; v <= maxU + 1e-9; v += stp) s += '<line x1="' + f.L + '" x2="' + (f.W - f.R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" stroke="var(--border)"/><text x="' + (f.L - 6) + '" y="' + (Y(v) + 3.5) + '" text-anchor="end">' + (v >= 1000 ? (v / 1000).toFixed(1) + "k" : Math.round(v)) + "</text>";
      var bw = (X(1) - X(0)) * 0.72;
      h.forEach(function (o, i) { s += '<rect x="' + (X(i) + (X(1) - X(0) - bw) / 2) + '" y="' + Y(o.usd) + '" width="' + bw + '" height="' + (Y(0) - Y(o.usd)) + '" fill="rgb(var(--phase-rgb))" opacity=".85" rx="2"/>'; });
      s += '<line x1="' + f.L + '" x2="' + (f.W - f.R) + '" y1="' + Y(cfg.budget / 24) + '" y2="' + Y(cfg.budget / 24) + '" stroke="var(--text-2)" stroke-dasharray="5 4"/>';
      var fast = firstFire(sim, cfg.budget, 12, 1, 4), slow = firstFire(sim, cfg.budget, 72, 6, 1.5);
      var lab = [];
      [[fast, "var(--red)", "fast"], [slow, "#d97706", "slow"]].forEach(function (a) { if (a[0] >= 0) { var x = X(a[0] * STEP / 60); s += '<line x1="' + x + '" x2="' + x + '" y1="' + (f.T + 12) + '" y2="' + (f.H - f.B) + '" stroke="' + a[1] + '" stroke-width="2"/>'; lab.push('<tspan style="fill:' + a[1] + '">' + a[2] + " " + hhmm(a[0]) + "</tspan>"); } });
      s += '<text x="' + (f.W - f.R) + '" y="14" text-anchor="end">' + (lab.length ? lab.join('<tspan>  </tspan>') : "no spend alert") + "</text>";
      s += bands(f, X) + hourAxis(f, narrow);
      root.querySelector("#sp-c1").innerHTML = s;
      // quality chart
      var g = frame(root.querySelector("#sp-c2"), "", narrow), X2 = X, lo = 0.6;
      var Yq = function (p) { return g.T + 12 + (1 - (p - lo) / (1 - lo)) * (g.H - g.B - g.T - 12); };
      var maxT = 8, Yt = function (pc) { return g.T + 12 + (1 - pc / maxT) * (g.H - g.B - g.T - 12); };
      var q = '<text class="ttl" x="' + g.L + '" y="14">judged pass rate per hour</text>';
      [0.6, 0.7, 0.8, 0.9, 1].forEach(function (p) { q += '<line x1="' + g.L + '" x2="' + (g.W - g.R) + '" y1="' + Yq(p) + '" y2="' + Yq(p) + '" stroke="var(--border)"/><text x="' + (g.L - 6) + '" y="' + (Yq(p) + 3.5) + '" text-anchor="end">' + Math.round(p * 100) + "%</text>"; });
      [0, 4, 8].forEach(function (pc) { q += '<text x="' + (g.W - g.R + 6) + '" y="' + (Yt(pc) + 3.5) + '">' + pc + "%</text>"; });
      q += '<line x1="' + g.L + '" x2="' + (g.W - g.R) + '" y1="' + Yq(0.9) + '" y2="' + Yq(0.9) + '" stroke="var(--red)" stroke-dasharray="5 4"/>';
      var tp = "";
      h.forEach(function (o, i) {
        var x = X2(i + 0.5);
        tp += (i ? "L" : "M") + x.toFixed(1) + " " + Yt(Math.min(maxT, o.trunc / o.req * 100)).toFixed(1);
        if (!o.judged) return;
        var c = o.ci, below = c.hi < 0.9;
        q += '<line x1="' + x + '" x2="' + x + '" y1="' + Yq(Math.max(lo, c.hi)) + '" y2="' + Yq(Math.max(lo, c.lo)) + '" stroke="' + (below ? "var(--red)" : "#3b82f6") + '" stroke-width="2"/><circle cx="' + x + '" cy="' + Yq(Math.max(lo, c.p)) + '" r="3" fill="' + (below ? "var(--red)" : "#3b82f6") + '"/>';
      });
      q += '<path d="' + tp + '" fill="none" stroke="#d97706" stroke-width="1.5"/>';
      q += bands(g, X2) + hourAxis(g, narrow);
      root.querySelector("#sp-c2").innerHTML = q;
      var inc = [];
      if (cfg.cache) inc.push('<span><i class="ln" style="background:#3b82f6;opacity:.7"></i>cache broken</span>');
      if (cfg.prompt) inc.push('<span><i class="ln" style="background:#8b5cf6;opacity:.7"></i>prompt changed</span>');
      if (cfg.tool) inc.push('<span><i class="ln" style="background:#d97706"></i>tool outage</span>');
      root.querySelector("#sp-inc").innerHTML = inc.length ? '<span>incident periods (bars along the top of both charts):</span>' + inc.join("") : "";
      // readouts
      var total = sim.usd.reduce(function (a, b) { return a + b; }, 0), reqs = sim.req.reduce(function (a, b) { return a + b; }, 0), judged = sim.judged.reduce(function (a, b) { return a + b; }, 0);
      var judgeUsd = judged * (2500 * 0.10 + 150 * 0.50) / 1e6;
      root.querySelector("#sp-s").textContent = usd(total) + " of " + usd(cfg.budget) + " (" + Math.round(total / cfg.budget * 100) + "%)";
      root.querySelector("#sp-q").textContent = k(reqs) + " · " + usd(total / reqs);
      root.querySelector("#sp-jc").textContent = k(judged) + " · " + usd(judgeUsd);
      var first = fast >= 0 && (slow < 0 || fast <= slow) ? "fast at " + hhmm(fast) : slow >= 0 ? "slow at " + hhmm(slow) : "none";
      root.querySelector("#sp-a").textContent = first;
      var from = cfg.prompt ? 13 : cfg.tool ? 17 : 0, det = (cfg.prompt || cfg.tool) ? detectHour(h, from, 0.9) : detectHour(h, 0, 0.9);
      root.querySelector("#sp-d").textContent = det >= 0 ? "hour " + String(det).padStart(2, "0") + ":00–" + String(det + 1).padStart(2, "0") + ":00" + (from ? " (" + (det - from + 1) + " h after the change)" : "") : (cfg.prompt || cfg.tool) ? "not detected" : "no drop (no incident)";
      var msg = [];
      if (cfg.cache) msg.push("From 09:00 every model call writes the 1,800-token prefix to the cache instead of reading it (a timestamp in the system prompt is enough): input cost per call rises " + ((600 * 4 + 1800 * 5) / (600 * 4 + 1800 * (0.95 * 0.2 + 0.05 * 5))).toFixed(1) + "×. Token counts per request do not change at all, so a tokens-per-request panel would not show it; only cache read and write counts, or cost, do.");
      if (cfg.prompt) msg.push("The 13:00 prompt change makes answers longer (cost) and truncates 5% of them (the amber line): a finish-reason metric shows that within minutes, long before the judge's sample is large enough to show the pass rate falling from 92% to 84%.");
      if (cfg.tool) msg.push("The tool outage doubles model calls per request and lowers quality for 90 minutes; a tool error-rate metric sees it at once.");
      if (fast < 0 && slow < 0) msg.push("No spend alert fires: either the budget is generous for this traffic or no incident raises the spend.");
      if (cfg.judge < 0.01 && (cfg.prompt || cfg.tool)) msg.push("With so few judged answers per hour the intervals are wide; raise the judged share to see the drop detected sooner, at the judge's cost.");
      root.querySelector("#sp-msg").textContent = msg.join(" ");
    }
    draw();
  }

  OG.onReady(function () { traceLab(); spendLab(); });
})();
