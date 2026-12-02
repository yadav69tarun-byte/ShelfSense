package com.shelvesense.backend.security;
import com.shelvesense.backend.user.entity.User; import io.jsonwebtoken.*; import io.jsonwebtoken.security.Keys; import org.springframework.stereotype.Service; import java.nio.charset.StandardCharsets; import java.security.Key; import java.time.Instant; import java.util.*;
@Service public class JwtService { private final JwtProperties props; private final Key key;
 public JwtService(JwtProperties props){this.props=props; if(props.secret()==null||props.secret().length()<32)throw new IllegalStateException("JWT_SECRET must be at least 32 characters"); key=Keys.hmacShaKeyFor(props.secret().getBytes(StandardCharsets.UTF_8));}
 public String create(User u){Instant now=Instant.now();return Jwts.builder().subject(u.getId().toString()).claim("role",u.getRole().name()).issuedAt(Date.from(now)).expiration(Date.from(now.plusSeconds(props.accessTokenMinutes()*60))).signWith(key).compact();}
 public UUID userId(String token){try{return UUID.fromString(Jwts.parser().verifyWith((javax.crypto.SecretKey)key).build().parseSignedClaims(token).getPayload().getSubject());}catch(JwtException|IllegalArgumentException e){throw e;}}
 public JwtProperties properties(){return props;}
}
