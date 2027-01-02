package com.exora.backend.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class MonitoringWebSocketConfig implements WebSocketConfigurer {

    private final MonitoringWebSocketHandler monitoringWebSocketHandler;
    private final String frontendOrigin;

    public MonitoringWebSocketConfig(
            MonitoringWebSocketHandler monitoringWebSocketHandler,
            @Value("${app.cors.allowed-origin:http://127.0.0.1:5173}")
            String frontendOrigin) {
        this.monitoringWebSocketHandler = monitoringWebSocketHandler;
        this.frontendOrigin = frontendOrigin;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(
                monitoringWebSocketHandler,
                "/ws/monitoring"
        ).setAllowedOrigins(frontendOrigin);
    }
}
