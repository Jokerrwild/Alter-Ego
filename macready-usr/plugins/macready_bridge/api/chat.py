import uuid
from datetime import datetime, timezone
from agent import AgentContext, AgentContextType, UserMessage
from helpers.api import ApiHandler, Request, Response
from initialize import initialize_agent
from usr.plugins.macready_bridge.helpers.auth import check_bridge_token


class MacReadyChat(ApiHandler):
    @classmethod
    def requires_auth(cls) -> bool:
        return False

    @classmethod
    def requires_csrf(cls) -> bool:
        return False

    async def process(self, input: dict, request: Request) -> dict | Response:
        auth_err = check_bridge_token(request)
        if auth_err:
            return auth_err

        message = str(input.get("message", "")).strip()
        if not message:
            return Response('{"error": "message is required"}', status=400, mimetype="application/json")

        context_id = str(input.get("context_id", "")).strip()
        agent_profile = str(input.get("agent_profile", "")).strip() or None
        async_mode = bool(input.get("async_mode", True))

        if context_id:
            context = AgentContext.use(context_id)
            if not context:
                return Response('{"error": "Context not found"}', status=404, mimetype="application/json")
        else:
            override_settings = {}
            if agent_profile:
                override_settings["agent_profile"] = agent_profile
            config = initialize_agent(override_settings=override_settings)
            context = AgentContext(config=config, type=AgentContextType.USER)
            AgentContext.use(context.id)
            context_id = context.id

        context.last_message = datetime.now(timezone.utc)
        msg_id = str(uuid.uuid4())
        context.log.log(
            type="user",
            heading="",
            content=message,
            id=msg_id,
        )

        task = context.communicate(UserMessage(message=message, id=msg_id))
        if async_mode:
            return {
                "context_id": context_id,
                "message_id": msg_id,
                "status": "running",
            }

        result = await task.result()
        return {
            "context_id": context_id,
            "message_id": msg_id,
            "status": "done",
            "response": result,
        }
