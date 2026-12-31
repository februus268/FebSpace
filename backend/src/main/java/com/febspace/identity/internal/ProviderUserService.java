package com.febspace.identity.internal;

import java.util.LinkedHashMap;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

@Service
public class ProviderUserService extends DefaultOAuth2UserService {
    private record GithubEmail(String email, boolean primary, boolean verified) {}

    @Override
    public OAuth2User loadUser(OAuth2UserRequest request) {
        OAuth2User user = super.loadUser(request);
        if (!"github".equals(request.getClientRegistration().getRegistrationId())) return user;

        // The public GitHub profile can omit the primary email.
        try {
            GithubEmail[] emails = RestClient.create().get()
                    .uri(request.getClientRegistration().getProviderDetails().getUserInfoEndpoint().getUri() + "/emails")
                    .headers(headers -> headers.setBearerAuth(request.getAccessToken().getTokenValue()))
                    .retrieve().body(GithubEmail[].class);
            if (emails != null) {
                for (var item : emails) {
                    if (item.primary() && item.verified() && item.email() != null) {
                        var attributes = new LinkedHashMap<>(user.getAttributes());
                        attributes.put("email", item.email());
                        return new DefaultOAuth2User(user.getAuthorities(), attributes, "id");
                    }
                }
            }
        } catch (RestClientException ex) {
            throw new OAuth2AuthenticationException(new OAuth2Error("github_email_unavailable"), ex);
        }
        throw new OAuth2AuthenticationException(new OAuth2Error("github_email_unverified"));
    }
}
